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
    super(
      ctx,
      `${i18n.t("review.translation_candidates")} (${candidates.length})`,
    );
    this.id = `review-translation-candidates-${locale}`;
    this.collapsibleState = TreeItemCollapsibleState.Collapsed;
    this.contextValue = "translation-candidate";
    this.iconPath = this.getIcon("translate-colored", false);
  }

  async getChildren() {
    return this.candidates.map(
      (c) => new ReviewTranslationCandidatesItem(this.ctx, c),
    );
  }
}
