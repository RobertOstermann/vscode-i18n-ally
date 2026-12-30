import type { ExtensionContext } from "vscode";
import { TreeItemCollapsibleState } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { LocaleNode } from "@/core/nodes";
import type { KeyUsage } from "@/core/types";
import { NodeHelper } from "@/utils/nodeHelper";

import { LocaleTreeItem } from "./localeTreeItem";

export class UsageReportTreeItem extends LocaleTreeItem {
  constructor(
    ctx: ExtensionContext,
    public readonly usage: KeyUsage,
    public readonly type: string,
  ) {
    super(
      ctx,
      CurrentFile.loader.getTreeNodeByKey(usage.keypath) ||
        new LocaleNode({ shadow: true, keypath: usage.keypath }),
      true,
    );

    const { length } = usage.occurrences;
    if (length) {
      this.label = `${this.label} (${length})`;
      this.collapsibleState = TreeItemCollapsibleState.Collapsed;
      this.contextValue = "";
    } else {
      this.collapsibleState = TreeItemCollapsibleState.None;
      this.contextValue = this.getUnusedContext();
    }
  }

  private getUnusedContext() {
    const values: string[] = [this.node.type];

    if (!this.node.readonly) {
      values.push("writable");
      if (NodeHelper.isEditable(this.node)) values.push("editable");
    }

    if (NodeHelper.isOpenable(this.node)) values.push("openable");

    values.push(`key_${this.type}`);

    return values.join("-");
  }
}
