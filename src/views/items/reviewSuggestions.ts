import type { ExtensionContext } from "vscode";
import { TreeItemCollapsibleState } from "vscode";

import type { ReviewCommentWithMeta } from "@/core/types";
import { i18n } from "@/i18n";

import { BaseTreeItem } from "./base";
import { ReviewSuggestionsItem } from "./reviewSuggestionsItem";

export class ReviewSuggestions extends BaseTreeItem {
  constructor(
    ctx: ExtensionContext,
    locale: string,
    public readonly comments: ReviewCommentWithMeta[],
  ) {
    super(ctx);
    this.id = `review-suggestions-${locale}`;
    this.collapsibleState = TreeItemCollapsibleState.Collapsed;
  }

  // @ts-expect-error
  get iconPath() {
    return this.getIcon("review-suggestions", false);
  }

  getLabel() {
    return `${i18n.t("review.suggestions")} (${this.comments.length})`;
  }

  async getChildren() {
    return this.comments.map((c) => new ReviewSuggestionsItem(this.ctx, c));
  }
}
