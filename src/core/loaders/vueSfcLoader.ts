import type { Uri } from "vscode";
import { Range, workspace, WorkspaceEdit } from "vscode";

import { Config } from "@/core/config";
import { Global } from "@/core/global";
import { LocaleTree } from "@/core/nodes";
import type { NodeOptions, PendingWrite } from "@/core/types";
import { File } from "@/utils/file";
import { unflatten } from "@/utils/flat";
import { Log } from "@/utils/log";
import type { SfcI18nBlock } from "@/utils/sfcI18n";
import { readSfcI18nBlocks, writeSfcI18nBlocks } from "@/utils/sfcI18n";
import { applyPendingToObject } from "@/utils/utils";

import { Loader } from "./loader";

export class VueSfcLoader extends Loader {
  constructor(public readonly uri: Uri) {
    super(`[SFC]${uri.fsPath}`);

    this.load();
  }

  private _sections: SfcI18nBlock[] | undefined;

  get filepath() {
    return this.uri.fsPath;
  }

  get files() {
    return [];
  }

  async load() {
    const filepath = this.filepath;
    Log.info(`📑 Loading sfc ${filepath}`);
    const doc = await workspace.openTextDocument(this.uri);
    this._sections = readSfcI18nBlocks(doc.getText());

    this.updateLocalesTree();
    this._onDidChange.fire(this.name);
  }

  private getOptions(locale: string, index: number): NodeOptions {
    return {
      filepath: this.uri.fsPath,
      locale: Config.normalizeLocale(locale),
      features: {
        VueSfc: true,
      },
      meta: {
        VueSfcSectionIndex: index,
        VueSfcLocale: locale,
      },
    };
  }

  _locales = new Set<string>();

  private updateLocalesTree() {
    this._flattenLocaleTree = {};
    this._locales = new Set();

    const tree = new LocaleTree({ keypath: "", features: { VueSfc: true } });
    for (const [index, section] of (this._sections ?? []).entries()) {
      const messages = unflatten(section.messages);
      for (const [locale, value] of Object.entries(messages)) {
        this._locales.add(Config.normalizeLocale(locale));
        this.updateTree(tree, value, "", "", this.getOptions(locale, index));
      }
    }
    this._localeTree = tree;
  }

  get locales() {
    return Array.from(this._locales);
  }

  async write(pendings: PendingWrite | PendingWrite[]) {
    if (!Array.isArray(pendings)) pendings = [pendings];
    pendings = pendings.filter((i) => i);

    if (!this._sections) return;

    for (const pending of pendings) {
      const record = this.getRecordByKey(pending.keypath, pending.locale, true);
      if (!record) continue;

      const section = this._sections[record.meta?.VueSfcSectionIndex ?? 0];
      if (!section) continue;

      const locale = record.meta?.VueSfcLocale || pending.locale;

      section.messages[locale] = applyPendingToObject(
        section.messages[locale] || {},
        pending.keypath,
        pending.value,
        await Global.requestKeyStyle(),
      );
    }

    const doc = await workspace.openTextDocument(this.uri);
    const content = writeSfcI18nBlocks(doc.getText(), this._sections);

    if (doc.isDirty) {
      const edit = new WorkspaceEdit();
      edit.replace(
        this.uri,
        new Range(doc.positionAt(0), doc.positionAt(Infinity)),
        content,
      );

      await workspace.applyEdit(edit);
    } else {
      await File.write(this.filepath, content);
    }

    await this.load();
  }

  canHandleWrites(pending: PendingWrite) {
    return !!this._sections && pending.filepath === this.filepath;
  }
}
