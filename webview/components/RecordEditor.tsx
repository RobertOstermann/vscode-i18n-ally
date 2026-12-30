import { AutoTextarea } from "@webview/components/ui/AutoTextarea";
import { Button } from "@webview/components/ui/Button";
import { setActiveLocale, useEditorState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { cn } from "cn";
import { Globe, MessageSquarePlus, PencilOff } from "lucide-react";
import { useState } from "react";

import type { EditorRecord, LocaleReview } from "@/protocol/messages";
import { getCommentState } from "@/utils/shared";

import { Comment } from "./Comment";
import { CommentForm } from "./CommentForm";
import { CommentStateIcon } from "./CommentStateIcon";
import { Flag } from "./Flag";
import { TranslationCandidate } from "./TranslationCandidate";

/** Text that is not saved yet, and the saved text it was made from. */
interface Draft {
  text: string;
  base: string;
}

/** Edits the message of one locale. It is saved when it loses the focus. */
export const RecordEditor = ({
  isActive,
  record,
  review,
}: {
  isActive: boolean;
  record: EditorRecord;
  review?: LocaleReview;
}) => {
  const t = useTranslate();
  const { config } = useEditorState();
  const [draft, setDraft] = useState<Draft>();
  const [isFocused, setIsFocused] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);

  // A draft is done when the file changed, unless the user is still typing
  const isDraft = draft && (isFocused || draft.base === record.value);
  const value = isDraft ? draft.text : record.value;

  const candidate = review?.translation_candidate;
  const comments = (review?.comments ?? []).filter((i) => !i.resolved);
  const { keypath, locale } = record;

  const onFocus = () => {
    setIsFocused(true);
    setDraft(undefined);
    setActiveLocale(locale);
  };

  const onBlur = () => {
    setIsFocused(false);
    if (value === record.value) return;
    setDraft({ text: value, base: record.value });
    vscode.postMessage({ type: "edit", data: { keypath, locale, value } });
  };

  return (
    <div
      className={cn(
        "mt-2 border-l-2 border-transparent pr-3 pl-2.5",
        isActive && "border-foreground",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 rounded-md bg-foreground/7 p-1.5",
          isActive && candidate && "rounded-b-none",
        )}
      >
        <Flag locale={locale} />
        <AutoTextarea
          aria-label={locale}
          placeholder={t("editor.empty")}
          readOnly={record.readonly}
          value={value}
          onFocus={onFocus}
          onBlur={onBlur}
          onChange={(event) =>
            setDraft({ text: event.target.value, base: record.value })
          }
        />

        {isActive && (
          <div className="flex shrink-0 items-center gap-2">
            {record.readonly && <PencilOff className="size-3.5 opacity-40" />}
            {!record.readonly &&
              !candidate &&
              locale !== config.sourceLanguage && (
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() =>
                    vscode.postMessage({
                      type: "translate",
                      data: { keypath, locale },
                    })
                  }
                >
                  <Globe />
                  {t("editor.translate")}
                </Button>
              )}
            {config.review && (
              <Button
                variant="soft"
                size="sm"
                onClick={() => setIsReviewing(!isReviewing)}
              >
                <MessageSquarePlus />
                {t("review.review")}
              </Button>
            )}
          </div>
        )}

        {config.review && (
          <div className="flex shrink-0 items-center gap-1">
            {!isActive && candidate && (
              <Globe className="size-4 shrink-0 opacity-30" />
            )}
            <CommentStateIcon state={getCommentState(comments)} />
          </div>
        )}
      </div>

      {isActive && candidate && (
        <TranslationCandidate candidate={candidate} record={record} />
      )}

      {config.review && (isActive || isReviewing) && (
        <>
          {comments.map((comment) => (
            <Comment key={comment.id} comment={comment} record={record} />
          ))}
          {isReviewing && (
            <CommentForm record={record} onDone={() => setIsReviewing(false)} />
          )}
        </>
      )}
    </div>
  );
};
