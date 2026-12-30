import { TreeItemCollapsibleState } from "vscode";

import { LocaleNode } from "@/core/nodes";
import { i18n } from "@/i18n";
import type { CurrentFileLocalesTreeProvider } from "@/views/providers/currentFileLocalesTreeProvider";

import { BaseTreeItem } from "./base";
import { LocaleTreeItem } from "./localeTreeItem";

export class CurrentFileNotFoundItem extends BaseTreeItem {
  constructor(public provider: CurrentFileLocalesTreeProvider) {
    super(provider.ctx);
  }

  // @ts-expect-error
  get iconPath() {
    return this.getIcon("warning");
  }

  // @ts-expect-error
  get description() {
    return this.getKeys().length.toString();
  }

  getLabel() {
    return i18n.t("view.current_file_keys_not_found", this.getKeys().length);
  }

  getKeys() {
    return this.provider.pathsNotFound;
  }

  // @ts-expect-error
  get collapsibleState() {
    if (this.getKeys().length) return TreeItemCollapsibleState.Collapsed;
    else return TreeItemCollapsibleState.None;
  }

  set collapsibleState(_) {}

  async getChildren() {
    return this.getKeys()
      .map((keypath) => new LocaleNode({ keypath, shadow: true }))
      .map((node) => new LocaleTreeItem(this.ctx, node, true));
  }
}
