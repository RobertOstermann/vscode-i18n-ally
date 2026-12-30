import type { ExtensionContext } from "vscode";

import { Commands } from "@/commands/commands";
import type { TranslationCandidateWithMeta } from "@/core/types";
import { i18n } from "@/i18n";

import { BaseTreeItem } from "./base";

export class ReviewTranslationCandidatesItem extends BaseTreeItem {
  constructor(
    ctx: ExtensionContext,
    public readonly candidate: TranslationCandidateWithMeta,
  ) {
    super(ctx, candidate.keypath);
    this.id = `translation-candidate-${candidate.locale}-${candidate.keypath}`;
    this.command = {
      title: i18n.t("review.apply_translation_candidate"),
      command: Commands.review_apply_translation,
      arguments: [candidate],
    };
    this.description = candidate.text;
    this.iconPath = this.getIcon("translate");
  }
}
