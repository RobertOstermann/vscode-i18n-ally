import type { ExtensionContext } from "vscode";
import { TreeItemCollapsibleState } from "vscode";

import type { Coverage } from "@/core/types";
import { decorateLocale } from "@/utils/unicodeDecorator";

import { BaseTreeItem } from "./base";

export abstract class ProgressBaseItem extends BaseTreeItem {
  constructor(
    public readonly ctx: ExtensionContext,
    public readonly node: Coverage,
  ) {
    super(ctx);
  }

  getLabel() {
    return decorateLocale(this.node.locale);
  }

  collapsibleState = TreeItemCollapsibleState.Collapsed;
}
