import { Button } from "@webview/components/ui/Button";
import { useEditorState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { Pencil, Quote, SquareCheck } from "lucide-react";
import { useState } from "react";

import type { ReviewComment } from "@/core/types";
import type { EditorRecord } from "@/protocol/messages";

import { Avatar } from "./Avatar";
import { CommentForm } from "./CommentForm";
import { CommentStateIcon } from "./CommentStateIcon";

const rowClass =
  "mt-1 flex items-center gap-2 rounded-md bg-foreground/4 px-2 py-1 text-xs";

export const Comment = ({
  comment,
  record,
}: {
  comment: ReviewComment;
  record: EditorRecord;
}) => {
  const t = useTranslate();
  const { config } = useEditorState();
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing)
    return (
      <CommentForm
        comment={comment}
        record={record}
        onDone={() => setIsEditing(false)}
      />
    );

  const { keypath, locale } = record;
  const type = comment.type ?? "comment";
  const isEditable = comment.user?.email === config.user?.email;

  return (
    <div className="flex gap-2 pl-4">
      <Avatar user={comment.user} />
      <div className="min-w-0 grow">
        <div className={rowClass}>
          <CommentStateIcon state={type} />
          {comment.comment ? (
            <span className="grow select-text">{comment.comment}</span>
          ) : (
            <span className="grow italic opacity-40">
              {t(`review.placeholder.${type}`)}
            </span>
          )}
          {isEditable && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              <Pencil />
              {t("review.edit")}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="hover:bg-approve/40"
            onClick={() =>
              vscode.postMessage({
                type: "review.resolve",
                keypath,
                locale,
                commentId: comment.id,
              })
            }
          >
            <SquareCheck />
            {t("review.resolve")}
          </Button>
        </div>

        {!record.readonly && comment.suggestion && (
          <div className={rowClass}>
            <Quote className="size-4 shrink-0 opacity-60" />
            <span className="grow select-text">{comment.suggestion}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                vscode.postMessage({
                  type: "review.apply-suggestion",
                  keypath,
                  locale,
                  commentId: comment.id,
                })
              }
            >
              {t("review.accept_suggestion")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
