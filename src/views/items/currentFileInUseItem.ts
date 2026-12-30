import { TreeItemCollapsibleState } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { i18n } from "@/i18n";
import { notEmpty } from "@/utils/utils";
import type { CurrentFileLocalesTreeProvider } from "@/views/providers/currentFileLocalesTreeProvider";

import { BaseTreeItem } from "./base";
import { LocaleTreeItem } from "./localeTreeItem";

export class CurrentFileInUseItem extends BaseTreeItem {
  constructor(readonly provider: CurrentFileLocalesTreeProvider) {
    super(provider.ctx);
  }

  // @ts-expect-error
  get iconPath() {
    return this.getIcon("checkmark");
  }

  getLabel() {
    return i18n.t("view.current_file_keys_in_use");
  }

  // @ts-expect-error
  get description() {
    return this.getKeys().length.toString();
  }

  getKeys() {
    return this.provider.pathsInUse;
  }

  // @ts-expect-error
  get collapsibleState() {
    if (this.getKeys().length) return TreeItemCollapsibleState.Expanded;
    else return TreeItemCollapsibleState.None;
  }

  set collapsibleState(_) {}

  async getChildren() {
    return this.getKeys()
      .map((key) => CurrentFile.loader.getTreeNodeByKey(key))
      .filter(notEmpty)
      .map((node) => new LocaleTreeItem(this.ctx, node, true));
  }
}
