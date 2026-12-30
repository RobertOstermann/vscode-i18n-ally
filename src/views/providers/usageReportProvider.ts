import type { ExtensionContext, TreeDataProvider, TreeView } from "vscode";
import { commands, EventEmitter, TreeItem } from "vscode";

import { Analyst } from "@/core/analyst";
import type { UsageReport } from "@/core/types";
import { i18n } from "@/i18n";
import { LocationTreeItem } from "@/views/items/locationTreeItem";
import { UsageReportRootItem } from "@/views/items/usageReportRootItem";
import { UsageReportTreeItem } from "@/views/items/usageReportTreeItem";

export class UsageReportProvider implements TreeDataProvider<TreeItem> {
  private _onDidChangeTreeData = new EventEmitter<TreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
  private usages: UsageReport = { active: [], idle: [], missing: [] };
  view: TreeView<TreeItem> | undefined;
  private rootItems: TreeItem[] = this.getRootItems();

  constructor(private ctx: ExtensionContext) {
    Analyst.onDidUsageReportChanged((u) => {
      this.set(u);
    });
  }

  private set(usages: UsageReport) {
    this.usages = usages;
    const { active, idle, missing } = usages;
    const hasReport = !!(active.length || idle.length || missing.length);

    commands.executeCommand("setContext", "i18n-ally-has-report", hasReport);
    this.rootItems = this.getRootItems();
    this.refresh();
    const [firstItem] = this.rootItems;
    if (hasReport && firstItem) this.view?.reveal(firstItem);
  }

  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  getTreeItem(element: TreeItem): TreeItem {
    return element;
  }

  private getRootItems(): TreeItem[] {
    const types = ["active", "idle", "missing"] as const;
    const items = types
      .filter((type) => this.usages[type].length)
      .map(
        (type) => new UsageReportRootItem(this.ctx, type, this.usages[type]),
      );

    return items.length
      ? items
      : [new TreeItem(i18n.t("view.usage_report_none"))];
  }

  async getChildren(element?: TreeItem): Promise<TreeItem[]> {
    if (!element) return this.rootItems;

    if (element instanceof UsageReportRootItem)
      return this.usages[element.key].map(
        (usage) => new UsageReportTreeItem(this.ctx, usage, element.key),
      );

    if (element instanceof UsageReportTreeItem)
      return await Promise.all(
        element.usage.occurrences.map(async (o) => {
          const location = await Analyst.getLocationOf(o);
          return new LocationTreeItem(this.ctx, location);
        }),
      );

    return [];
  }

  getParent() {
    return null;
  }
}
