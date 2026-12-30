import { TreeItemCollapsibleState } from "vscode";

import { LocaleNode } from "@/core/nodes";
import { i18n } from "@/i18n";
import type { CurrentFileLocalesTreeProvider } from "@/views/providers/currentFileLocalesTreeProvider";

import { BaseTreeItem } from "./base";
import { LocaleTreeItem } from "./localeTreeItem";

export class CurrentFileNotFoundItem extends BaseTreeItem {
  constructor(readonly provider: CurrentFileLocalesTreeProvider) {
    super(
      provider.ctx,
      i18n.t("view.current_file_keys_not_found", provider.pathsNotFound.length),
    );
    const { length } = this.getKeys();
    this.iconPath = this.getIcon("warning");
    this.description = length.toString();
    this.collapsibleState = length
      ? TreeItemCollapsibleState.Collapsed
      : TreeItemCollapsibleState.None;
  }

  getKeys() {
    return this.provider.pathsNotFound;
  }

  async getChildren() {
    return this.getKeys()
      .map((keypath) => new LocaleNode({ keypath, shadow: true }))
      .map((node) => new LocaleTreeItem(this.ctx, node, true));
  }
}
