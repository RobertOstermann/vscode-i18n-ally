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
    root: ProgressRootItem,
    labelKey: string,
    icon: string,
    private readonly keys: string[],
  ) {
    super(root.ctx, root.node, `${i18n.t(labelKey)} (${keys.length})`);
    this.id = `progress-${this.node.locale}-${labelKey}`;
    this.iconPath = this.getIcon(icon);
    if (!keys.length) this.collapsibleState = TreeItemCollapsibleState.None;
  }

  getKeys() {
    return this.keys;
  }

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
