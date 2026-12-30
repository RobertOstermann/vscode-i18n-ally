import { Button } from "@webview/components/ui/Button";
import { IconButton } from "@webview/components/ui/IconButton";
import { formatTimeAgo } from "@webview/lib/format";
import { useEditorState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { cn } from "cn";
import { Pencil, Quote, SquareCheck } from "lucide-react";
import { useState } from "react";

import type { ReviewComment } from "@/core/types";
import type { EditorRecord } from "@/protocol/messages";

import { Avatar } from "./Avatar";
import { CommentForm } from "./CommentForm";
import { CommentStateIcon } from "./CommentStateIcon";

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
  const [now] = useState(() => Date.now());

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

  const language = document.documentElement.lang;

  return (
    <div className="mt-3 flex gap-2.5">
      <Avatar user={comment.user} />
      <div className="min-w-0 grow">
        <div className="flex min-h-7 items-center gap-1.5 text-xs">
          <CommentStateIcon state={type} />
          <span className="truncate font-medium">
            {comment.user?.name || t("review.unknown_user")}
          </span>
          {comment.time && (
            <time
              className="shrink-0 text-muted-foreground"
              dateTime={comment.time}
              title={new Date(comment.time).toLocaleString(language)}
            >
              {formatTimeAgo(comment.time, language, now)}
            </time>
          )}
          <div className="ml-auto flex shrink-0">
            {isEditable && (
              <IconButton
                label={t("review.edit")}
                onClick={() => setIsEditing(true)}
              >
                <Pencil />
              </IconButton>
            )}
            <IconButton
              label={t("review.resolve")}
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
            </IconButton>
          </div>
        </div>

        <p
          className={cn(
            "break-words whitespace-pre-wrap select-text",
            !comment.comment && "text-muted-foreground italic",
          )}
        >
          {comment.comment || t(`review.placeholder.${type}`)}
        </p>

        {comment.suggestion && (
          <div className="mt-1.5 flex items-center gap-2 rounded-md bg-muted py-1 pr-1 pl-2.5">
            <Quote className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 grow break-words whitespace-pre-wrap select-text">
              {comment.suggestion}
            </span>
            {!record.readonly && (
              <Button
                variant="soft"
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
            )}
          </div>
        )}
      </div>
    </div>
  );
};
