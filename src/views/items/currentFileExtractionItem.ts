import { TreeItemCollapsibleState, window } from "vscode";

import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { i18n } from "@/i18n";
import type { CurrentFileLocalesTreeProvider } from "@/views/providers/currentFileLocalesTreeProvider";

import { BaseTreeItem } from "./base";
import { HardStringDetectResultItem } from "./hardStringDetectResultItem";

export class CurrentFileExtractionItem extends BaseTreeItem {
  constructor(readonly provider: CurrentFileLocalesTreeProvider) {
    super(provider.ctx, i18n.t("view.current_file_hard_strings"));

    this.contextValue = "i18n-ally-hard-string-root";

    const langId = window.activeTextEditor?.document.languageId || "unknown";
    if (Global.getExtractionFrameworksByLang(langId).length) {
      this.collapsibleState = Config.extractAutoDetect
        ? TreeItemCollapsibleState.Expanded
        : TreeItemCollapsibleState.Collapsed;
      this.iconPath = this.getIcon("symbol-string");
      this.description = this.getCount();
    } else {
      this.collapsibleState = TreeItemCollapsibleState.None;
      this.iconPath = this.getIcon("symbol-string-gray");
      this.description = i18n.t(
        "view.current_file_hard_strings_not_supported",
        langId,
      );
    }
  }

  private getCount() {
    const length = CurrentFile.hardStrings?.length;
    if (length !== undefined) return length.toString();
    return this.collapsibleState === TreeItemCollapsibleState.Collapsed
      ? i18n.t("view.current_file_hard_strings_expand_to_detect")
      : "";
  }

  async getChildren() {
    if (this.collapsibleState === TreeItemCollapsibleState.None) return [];

    await CurrentFile.detectHardStrings();

    return (
      CurrentFile.hardStrings?.map(
        (i) => new HardStringDetectResultItem(this.ctx, i),
      ) || []
    );
  }
}
