import { TreeItemCollapsibleState } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { i18n } from "@/i18n";
import { notEmpty } from "@/utils/utils";
import type { CurrentFileLocalesTreeProvider } from "@/views/providers/currentFileLocalesTreeProvider";

import { BaseTreeItem } from "./base";
import { LocaleTreeItem } from "./localeTreeItem";

export class CurrentFileInUseItem extends BaseTreeItem {
  constructor(readonly provider: CurrentFileLocalesTreeProvider) {
    super(provider.ctx, i18n.t("view.current_file_keys_in_use"));
    const { length } = this.getKeys();
    this.iconPath = this.getIcon("checkmark");
    this.description = length.toString();
    this.collapsibleState = length
      ? TreeItemCollapsibleState.Expanded
      : TreeItemCollapsibleState.None;
  }

  getKeys() {
    return this.provider.pathsInUse;
  }

  async getChildren() {
    return this.getKeys()
      .map((key) => CurrentFile.loader.getTreeNodeByKey(key))
      .filter(notEmpty)
      .map((node) => new LocaleTreeItem(this.ctx, node, true));
  }
}
