import type { ExtensionContext } from "vscode";
import { TreeItemCollapsibleState } from "vscode";

import type { Coverage } from "@/core/types";
import { decorateLocale } from "@/utils/unicodeDecorator";

import { BaseTreeItem } from "./base";

export abstract class ProgressBaseItem extends BaseTreeItem {
  constructor(
    ctx: ExtensionContext,
    public readonly node: Coverage,
    label = decorateLocale(node.locale),
  ) {
    super(ctx, label);
    this.collapsibleState = TreeItemCollapsibleState.Collapsed;
  }
}
