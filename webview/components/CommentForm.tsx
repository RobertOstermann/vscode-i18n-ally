import { AutoTextarea } from "@webview/components/ui/AutoTextarea";
import { Button } from "@webview/components/ui/Button";
import { useEditorState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { Check, Diff, MessageSquare } from "lucide-react";
import { useState } from "react";

import type { ReviewComment } from "@/core/types";
import type { EditorRecord } from "@/protocol/messages";

import { Avatar } from "./Avatar";

/** Adds a review comment, or edits `comment`. */
export const CommentForm = ({
  comment,
  onDone,
  record,
}: {
  comment?: ReviewComment;
  onDone: () => void;
  record: EditorRecord;
}) => {
  const t = useTranslate();
  const { config } = useEditorState();
  const [text, setText] = useState(comment?.comment ?? "");
  const [suggestion, setSuggestion] = useState(comment?.suggestion ?? "");

  const post = (type: NonNullable<ReviewComment["type"]>) => {
    const { keypath, locale } = record;
    const data = { ...comment, comment: text, suggestion, type };

    if (comment)
      vscode.postMessage({
        type: "review.edit",
        keypath,
        locale,
        data: { ...data, id: comment.id },
      });
    else vscode.postMessage({ type: "review.comment", keypath, locale, data });

    onDone();
  };

  return (
    <div className="mt-1 flex gap-2 pl-4">
      <Avatar user={config.user} />
      <div className="min-w-0 grow rounded-md bg-foreground/7 px-3 py-2">
        <label className="block text-xs opacity-80">
          {t("review.comment")}
          <AutoTextarea
            className="my-1 rounded-md bg-foreground/7 px-2 py-1"
            placeholder={t("review.optional")}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        {!record.readonly && (
          <label className="mt-2 block text-xs opacity-80">
            {t("review.suggestion")}
            <AutoTextarea
              className="my-1 rounded-md bg-foreground/7 px-2 py-1"
              placeholder={t("review.optional")}
              value={suggestion}
              onChange={(event) => setSuggestion(event.target.value)}
            />
          </label>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button
            variant="soft"
            size="sm"
            className="hover:bg-approve/40"
            disabled={!!suggestion}
            onClick={() => post("approve")}
          >
            <Check />
            {t("review.approve")}
          </Button>
          <Button
            variant="soft"
            size="sm"
            className="hover:bg-request-change/40"
            onClick={() => post("request_change")}
          >
            <Diff />
            {t("review.request_change")}
          </Button>
          <Button
            variant="soft"
            size="sm"
            className="hover:bg-comment/40"
            disabled={!text}
            onClick={() => post("comment")}
          >
            <MessageSquare />
            {t("review.leave_comment")}
          </Button>
          <Button variant="soft" size="sm" onClick={onDone}>
            {t("prompt.button_cancel")}
          </Button>
        </div>
      </div>
    </div>
  );
};
