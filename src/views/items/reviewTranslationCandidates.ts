import type { ExtensionContext } from "vscode";
import { TreeItemCollapsibleState } from "vscode";

import type { TranslationCandidateWithMeta } from "@/core/types";
import { i18n } from "@/i18n";

import { BaseTreeItem } from "./base";
import { ReviewTranslationCandidatesItem } from "./reviewTranslationCandidatesItem";

export class ReviewTranslationCandidates extends BaseTreeItem {
  constructor(
    ctx: ExtensionContext,
    locale: string,
    public readonly candidates: TranslationCandidateWithMeta[],
  ) {
    super(ctx);
    this.id = `review-translation-candidates-${locale}`;
    this.collapsibleState = TreeItemCollapsibleState.Collapsed;
    this.contextValue = "translation-candidate";
  }

  // @ts-expect-error
  get iconPath() {
    return this.getIcon("translate-colored", false);
  }

  getLabel() {
    return `${i18n.t("review.translation_candidates")} (${this.candidates.length})`;
  }

  async getChildren() {
    return this.candidates.map(
      (c) => new ReviewTranslationCandidatesItem(this.ctx, c),
    );
  }
}
