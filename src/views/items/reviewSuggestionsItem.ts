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
    super(ctx, comment.user?.name || i18n.t("review.unknown_user"));
    this.id = `suggestion_${comment.id}`;
    this.command = {
      title: i18n.t("review.apply_suggestion"),
      command: Commands.review_apply_suggestion,
      arguments: [comment],
    };
    this.iconPath = Uri.parse(getAvatarFromEmail(comment.user?.email));
    const text = comment.suggestion ? `${comment.suggestion}  ` : "";
    this.description = `${text}・ "${comment.keypath}"`;
  }
}
