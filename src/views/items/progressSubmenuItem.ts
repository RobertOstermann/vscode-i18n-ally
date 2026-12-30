import { TreeItemCollapsibleState } from "vscode";

import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { i18n } from "@/i18n";
import { notEmpty } from "@/utils/utils";

import { LocaleTreeItem } from "./localeTreeItem";
import { ProgressBaseItem } from "./progressBaseItem";
import type { ProgressRootItem } from "./progressRootItem";

export abstract class ProgressSubmenuItem extends ProgressBaseItem {
  constructor(
    protected root: ProgressRootItem,
    public readonly labelKey: string,
    public readonly icon?: string,
  ) {
    super(root.ctx, root.node);
    this.id = `progress-${this.node.locale}-${labelKey}`;
  }

  // @ts-expect-error
  get iconPath() {
    if (this.icon) return this.getIcon(this.icon);
  }

  getLabel() {
    return i18n.t(this.labelKey) + this.getSuffix();
  }

  getSuffix() {
    return ` (${this.getKeys().length})`;
  }

  abstract getKeys(): string[];

  // @ts-expect-error
  get collapsibleState() {
    if (this.getKeys().length) return TreeItemCollapsibleState.Collapsed;
    else return TreeItemCollapsibleState.None;
  }

  set collapsibleState(_) {}
  async getChildren() {
    const locales = Array.from(
      new Set([this.node.locale, Config.sourceLanguage]),
    );
    return this.getKeys()
      .map((key) => CurrentFile.loader.getTreeNodeByKey(key))
      .filter(notEmpty)
      .map(
        (node) =>
          new LocaleTreeItem(this.ctx, node, true, this.node.locale, locales),
      );
  }
}
