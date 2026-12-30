import { partition, uniq } from "lodash";
import type {
  Event,
  ExtensionContext,
  TreeDataProvider,
  TreeItem,
} from "vscode";
import { EventEmitter, window } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { KeyDetector } from "@/core/keyDetector";
import { resolveFlattenRootKeypath } from "@/utils/utils";
import type { BaseTreeItem } from "@/views/items/base";
import { CurrentFileExtractionItem } from "@/views/items/currentFileExtractionItem";
import { CurrentFileInUseItem } from "@/views/items/currentFileInUseItem";
import { CurrentFileNotFoundItem } from "@/views/items/currentFileNotFoundItem";

export class CurrentFileLocalesTreeProvider implements TreeDataProvider<BaseTreeItem> {
  protected name = "CurrentFileLocalesTreeProvider";
  private _onDidChangeTreeData: EventEmitter<BaseTreeItem | undefined> =
    new EventEmitter<BaseTreeItem | undefined>();
  readonly onDidChangeTreeData: Event<BaseTreeItem | undefined> =
    this._onDidChangeTreeData.event;

  private _pathsNotFound: string[] = [];
  private _pathsInUse: string[] = [];
  public paths: string[] = [];
  public pathsExists: string[] = [];

  /** The section with the hard-coded strings */
  get hardStringsItem() {
    return new CurrentFileExtractionItem(this);
  }

  constructor(public ctx: ExtensionContext) {
    this.loadCurrentDocument();

    CurrentFile.onInvalidate(() => this.loadCurrentDocument());
    CurrentFile.onHardStringDetected(() => this.refresh());
  }

  getTreeItem(element: BaseTreeItem): TreeItem {
    return element;
  }

  /** VS Code needs it to reveal a section, those are at the top. */
  getParent() {
    return undefined;
  }

  async getChildren(element?: BaseTreeItem) {
    if (element) return await element.getChildren();

    const items: BaseTreeItem[] = [
      new CurrentFileInUseItem(this),
      new CurrentFileNotFoundItem(this),
      this.hardStringsItem,
    ];

    return items;
  }

  protected refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  loadCurrentDocument() {
    const editor = window.activeTextEditor;

    if (!editor) return;

    if (!Global.isLanguageIdSupported(editor.document.languageId))
      this.paths = [];
    else
      this.paths = uniq(KeyDetector.getKeys(editor.document).map((i) => i.key));

    this.updatePathsExists();
    this.refresh();
  }

  public get pathsInUse() {
    return this._pathsInUse;
  }

  public get pathsNotFound() {
    return this._pathsNotFound;
  }

  updatePathsExists() {
    this.pathsExists = Object.values(CurrentFile.loader.flattenLocaleTree).map(
      (i) => resolveFlattenRootKeypath(i.keypath),
    );
    const existing = new Set(this.pathsExists);
    const [inUse, notFound] = partition(this.paths, (i) => existing.has(i));

    // keys that only exist as derived keys, e.g. `key_one` for `key`, are in use
    const rules = Global.derivedKeyRules;
    const sourceKeys = new Set(
      this.pathsExists.flatMap((key) =>
        rules.map((rule) => rule.exec(key)?.[1]),
      ),
    );
    const [derived, missing] = partition(notFound, (i) => sourceKeys.has(i));

    this._pathsInUse = [...inUse, ...derived];
    this._pathsNotFound = missing;
  }
}
