import type { ExtensionContext } from "vscode";
import { Uri } from "vscode";

import { Commands } from "@/commands/commands";
import type { ReviewCommentWithMeta } from "@/core/types";
import { i18n } from "@/i18n";
import { getAvatarFromEmail } from "@/utils/shared";

import { BaseTreeItem } from "./base";

export class ReviewRequestChangesItem extends BaseTreeItem {
  constructor(
    ctx: ExtensionContext,
    public readonly comment: ReviewCommentWithMeta,
  ) {
    super(ctx, comment.user?.name || i18n.t("review.unknown_user"));
    this.id = `request_change_${comment.id}`;
    this.command = {
      title: i18n.t("command.open_in_editor"),
      command: Commands.open_in_editor,
      arguments: [
        {
          keypath: comment.keypath,
          locale: comment.locale,
          comment: comment.id,
        },
      ],
    };
    this.iconPath = Uri.parse(getAvatarFromEmail(comment.user?.email));
    const text = comment.comment ? `${comment.comment}  ` : "";
    this.description = `${text}・ "${comment.keypath}"`;
  }
}
