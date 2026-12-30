import type { ExtensionContext } from "vscode";
import { Uri } from "vscode";

import { Commands } from "@/commands/commands";
import type { ReviewCommentWithMeta } from "@/core/types";
import { i18n } from "@/i18n";
import { getAvatarFromEmail } from "@/utils/shared";

import { BaseTreeItem } from "./base";

export class ReviewSuggestionsItem extends BaseTreeItem {
  constructor(
    ctx: ExtensionContext,
    public readonly comment: ReviewCommentWithMeta,
  ) {
    super(ctx);
    this.id = `suggestion_${comment.id}`;
    this.command = {
      title: i18n.t("review.apply_suggestion"),
      command: Commands.review_apply_suggestion,
      arguments: [comment],
    };
  }

  // @ts-expect-error
  get iconPath() {
    return Uri.parse(getAvatarFromEmail(this.comment.user?.email));
  }

  getLabel() {
    return this.comment.user?.name || i18n.t("review.unknown_user");
  }

  // @ts-expect-error
  get description() {
    const suggestion = this.comment.suggestion
      ? `${this.comment.suggestion}  `
      : "";
    return `${suggestion}・ "${this.comment.keypath}"`;
  }

  set description(_) {}
}
