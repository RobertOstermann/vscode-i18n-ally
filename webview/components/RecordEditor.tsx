import { AutoTextarea } from "@webview/components/ui/AutoTextarea";
import { Badge } from "@webview/components/ui/Badge";
import { IconButton } from "@webview/components/ui/IconButton";
import { focusEnd } from "@webview/lib/focusEnd";
import { getLocaleName } from "@webview/lib/format";
import { updateState, useEditorState } from "@webview/lib/store";
import { useDraft } from "@webview/lib/useDraft";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { cn } from "cn";
import {
  FileSymlink,
  Globe,
  LoaderCircle,
  MessageSquarePlus,
} from "lucide-react";
import type { KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";

import type { EditorRecord, LocaleReview } from "@/protocol/messages";
import { getCommentState } from "@/utils/shared";

import { Comment } from "./Comment";
import { CommentForm } from "./CommentForm";
import { CommentStateIcon } from "./CommentStateIcon";
import { Flag } from "./Flag";
import { TranslationCandidate } from "./TranslationCandidate";

const saveKeys = navigator.userAgent.includes("Mac") ? "⌘Enter" : "Ctrl+Enter";

/** Puts the focus on the next message that can be edited, if there is one. */
const focusNext = (textarea: HTMLTextAreaElement) => {
  const all = Array.from(
    document.querySelectorAll<HTMLTextAreaElement>(
      "textarea[data-message]:not([readonly])",
    ),
  );
  const next = all[all.indexOf(textarea) + 1];
  if (next) next.focus();
  else textarea.blur();
};

/** Edits the message of one locale. It is saved when it loses the focus. */
export const RecordEditor = ({
  canTranslate,
  isActive,
  isTranslating,
  record,
  review,
}: {
  /** Whether there is a source message */
  canTranslate: boolean;
  isActive: boolean;
  isTranslating: boolean;
  record: EditorRecord;
  review?: LocaleReview;
}) => {
  const t = useTranslate();
  const { config, focusRequest } = useEditorState();
  const [isReviewing, setIsReviewing] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  const { keypath, locale } = record;
  const { fieldProps, isChanged, isFocused } = useDraft(record.value, (value) =>
    vscode.postMessage({ type: "edit", data: { keypath, locale, value } }),
  );

  // the extension can open a key at a locale
  useEffect(() => {
    if (isActive) cardRef.current?.scrollIntoView({ block: "nearest" });
  }, [isActive]);

  // and ask to edit the message there, or the translation that is suggested
  const candidate = review?.translation_candidate;
  const isEditRequested = isActive && !!focusRequest;
  const isCandidateRequested =
    isEditRequested && focusRequest === "candidate" && !!candidate;
  const isMessageRequested = isEditRequested && !isCandidateRequested;

  useEffect(() => {
    if (!isMessageRequested) return;
    focusEnd(cardRef.current?.querySelector("textarea"));
    updateState({ focusRequest: undefined });
  }, [isMessageRequested]);

  const isSource = locale === config.sourceLanguage;
  const isDisplay = locale === config.displayLanguage && !isSource;
  const comments = (review?.comments ?? []).filter((i) => !i.resolved);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      focusNext(event.currentTarget);
    } else {
      fieldProps.onKeyDown(event);
    }
  };

  return (
    <section
      ref={cardRef}
      aria-label={locale}
      className={cn(
        "rounded-lg border bg-card p-2.5",
        isActive && "border-ring",
      )}
    >
      <div className="mb-1.5 flex min-h-7 items-center gap-2">
        <Flag locale={locale} />
        <span className="font-mono text-xs font-semibold">{locale}</span>
        <span className="min-w-0 truncate text-xs text-muted-foreground">
          {getLocaleName(locale, document.documentElement.lang)}
        </span>
        {isSource && <Badge>{t("editor.source")}</Badge>}
        {isDisplay && <Badge variant="outline">{t("editor.display")}</Badge>}
        {record.readonly && (
          <Badge variant="outline">{t("editor.readonly")}</Badge>
        )}
        {!record.value && !candidate && (
          <Badge variant="warning">{t("editor.missing")}</Badge>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {config.review && (
            <CommentStateIcon state={getCommentState(comments)} />
          )}
          {!record.readonly && !isSource && (
            <IconButton
              label={t(
                isTranslating ? "editor.translating" : "editor.translate",
              )}
              tooltip={canTranslate ? undefined : t("editor.no_source")}
              disabled={isTranslating || !canTranslate}
              onClick={() =>
                vscode.postMessage({
                  type: "translate",
                  data: { keypath, locale },
                })
              }
            >
              {isTranslating ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Globe />
              )}
            </IconButton>
          )}
          {config.review && (
            <IconButton
              label={t("review.review")}
              aria-pressed={isReviewing}
              onClick={() => setIsReviewing(!isReviewing)}
            >
              <MessageSquarePlus />
            </IconButton>
          )}
          {record.filepath && (
            <IconButton
              label={t("editor.open_file")}
              onClick={() =>
                vscode.postMessage({ type: "open-file", keypath, locale })
              }
            >
              <FileSymlink />
            </IconButton>
          )}
        </div>
      </div>

      <AutoTextarea
        data-message
        aria-label={locale}
        placeholder={t("editor.empty")}
        readOnly={record.readonly}
        {...fieldProps}
        onFocus={() => {
          fieldProps.onFocus();
          updateState({ activeLocale: locale });
        }}
        onKeyDown={onKeyDown}
      />
      {isFocused && isChanged && (
        <p className="mt-1 text-right text-[11px] text-muted-foreground">
          {t("editor.save_hint", saveKeys)}
        </p>
      )}

      {candidate && (
        <TranslationCandidate
          candidate={candidate}
          isEditRequested={isCandidateRequested}
          record={record}
        />
      )}

      {config.review &&
        comments.map((comment) => (
          <Comment key={comment.id} comment={comment} record={record} />
        ))}
      {config.review && isReviewing && (
        <CommentForm record={record} onDone={() => setIsReviewing(false)} />
      )}
    </section>
  );
};
