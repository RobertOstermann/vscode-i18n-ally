import type { ExtensionContext } from "vscode";
import { TreeItemCollapsibleState } from "vscode";

import type { KeyUsage } from "@/core/types";
import { i18n } from "@/i18n";

import { BaseTreeItem } from "./base";

export class UsageReportRootItem extends BaseTreeItem {
  constructor(
    ctx: ExtensionContext,
    public readonly key: "active" | "idle" | "missing",
    public readonly keys: KeyUsage[],
  ) {
    super(
      ctx,
      {
        active: i18n.t("view.usage_keys_in_use", keys.length),
        idle: i18n.t("view.usage_keys_not_in_use", keys.length),
        missing: i18n.t("view.usage_keys_missing", keys.length),
      }[key],
    );
    this.iconPath = this.getIcon(
      {
        active: "checkmark",
        idle: "warning",
        missing: "icon-unknown",
      }[key],
    );
    this.collapsibleState = TreeItemCollapsibleState.Collapsed;
    this.contextValue = `usage_${key}`;
    this.id = `usage-root-${key}`;
  }
}
