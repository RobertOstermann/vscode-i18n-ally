import { uniq } from "lodash";
import type { Disposable } from "vscode";

import { Config } from "@/core/config";
import { getFulfillAllWrites } from "@/core/fulfill";
import type { FlattenLocaleTree, LocaleNode } from "@/core/nodes";
import { LocaleTree } from "@/core/nodes";
import { Translator } from "@/core/translator";
import type { PendingWrite } from "@/core/types";
import { Log } from "@/utils/log";

import { Loader } from "./loader";

export class ComposedLoader extends Loader {
  constructor() {
    super("[Composed]");
    this._disposables.push(
      Translator.onDidChange(() => this._onDidChange.fire("")),
    );
  }

  _loaders: Loader[] = [];
  _watchers: Disposable[] = [];
  _isFlattenLocaleTreeDirty = true;
  _composedRoot: LocaleTree | undefined;

  get files() {
    return this._loaders.flatMap((l) => l.files);
  }

  get loaders() {
    return this._loaders;
  }

  set loaders(value: Loader[]) {
    this._watchers.forEach((d) => d.dispose());
    this._loaders = value;
    this._watchers = this.loaders.map((loader) =>
      loader.onDidChange((e) => this.fire(`${e}+${this.name}`)),
    );
    this._isFlattenLocaleTreeDirty = true;
    this._composedRoot = undefined;
  }

  get loadersReversed() {
    return this._loaders.toReversed();
  }

  get root(): LocaleTree {
    if (this._composedRoot) return this._composedRoot;

    const children: Record<string | number, LocaleTree | LocaleNode> = {};
    for (const loader of this._loaders)
      Object.assign(children, loader.root.children);
    this._composedRoot = new LocaleTree({ keypath: "", children });
    return this._composedRoot;
  }

  get flattenLocaleTree(): FlattenLocaleTree {
    if (!this._isFlattenLocaleTreeDirty) return this._flattenLocaleTree;

    this._flattenLocaleTree = {};
    for (const loader of this._loaders)
      Object.assign(this._flattenLocaleTree, loader.flattenLocaleTree);
    this._isFlattenLocaleTreeDirty = false;
    return this._flattenLocaleTree;
  }

  get locales(): string[] {
    return uniq(this._loaders.flatMap((l) => l.locales));
  }

  getNamespaceFromFilepath(filepath: string) {
    for (const loader of this.loadersReversed) {
      const value = loader.getNamespaceFromFilepath(filepath);
      if (value) return value;
    }
  }

  getTreeNodeByKey(keypath: string, tree?: LocaleTree) {
    for (const loader of this.loadersReversed) {
      const value = loader.getTreeNodeByKey(keypath, tree);
      if (value) return value;
    }
  }

  getFilepathByKey(keypath: string, locale?: string) {
    for (const loader of this.loadersReversed) {
      const value = loader.getFilepathByKey(keypath, locale);
      if (value) return value;
    }
  }

  getValueByKey(
    keypath: string,
    locale?: string,
    maxLength = 0,
    stringifySpace?: number,
  ) {
    for (const loader of this.loadersReversed) {
      const value = loader.getValueByKey(
        keypath,
        locale,
        maxLength,
        stringifySpace,
      );
      if (value) return value;
    }
  }

  fire(src?: string) {
    this._isFlattenLocaleTreeDirty = true;
    this._composedRoot = undefined;
    this._onDidChange.fire(src || this.name);
  }

  /** Sends messages of a single file component there, not to a locale file. */
  private withComponent(pending: PendingWrite): PendingWrite {
    if (pending.filepath) return pending;

    const node = this.getTreeNodeByKey(pending.keypath);
    if (node?.type !== "node") return pending;

    const record = Object.values(node.locales).find(
      ({ features }) => features?.VueSfc || features?.FluentVueSfc,
    );
    if (!record) return pending;

    const { features, filepath } = record;
    return { ...pending, features, filepath };
  }

  async prepareWrite(pending: PendingWrite, picked: Map<string, string>) {
    pending = this.withComponent(pending);
    const loader = this.loadersReversed.find((l) => l.canHandleWrites(pending));
    if (!loader) throw new Error(`No locale file for "${pending.keypath}"`);
    return await loader.prepareWrite(pending, picked);
  }

  async write(
    pendings: PendingWrite | PendingWrite[],
    triggerFulfilled = true,
  ) {
    if (!Array.isArray(pendings)) pendings = [pendings];

    if (Config.keepFulfilled && triggerFulfilled) {
      pendings = [
        ...getFulfillAllWrites(pendings.map((i) => i.keypath)),
        ...pendings,
      ];
    }

    pendings = pendings.filter((i) => i).map((i) => this.withComponent(i));

    const loaders = this.loadersReversed;
    const distributed = new Map<Loader, PendingWrite[]>();
    for (const pending of pendings) {
      const loader = loaders.find((l) => l.canHandleWrites(pending));
      if (loader)
        distributed.set(loader, [...(distributed.get(loader) ?? []), pending]);
      else Log.info(`💥 Unhandled write ${JSON.stringify(pending)}`);
    }

    await Promise.all(
      Array.from(distributed, ([loader, writes]) => loader.write(writes)),
    );
  }

  // TODO: sfc merge tree nodes
}
