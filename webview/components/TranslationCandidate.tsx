import { AutoTextarea } from "@webview/components/ui/AutoTextarea";
import { Button } from "@webview/components/ui/Button";
import { focusEnd } from "@webview/lib/focusEnd";
import { updateState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { cn } from "cn";
import { Check, Globe, Pencil, X } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";

import type { TranslationCandidate as Candidate } from "@/core/types";
import type { EditorRecord } from "@/protocol/messages";

/** A machine translation that is not applied yet. It can be changed first. */
export const TranslationCandidate = ({
  candidate,
  isEditRequested,
  record: { keypath, locale },
}: {
  candidate: Candidate;
  /** Whether the extension asked to edit it */
  isEditRequested: boolean;
  record: EditorRecord;
}) => {
  const t = useTranslate();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  /** The changed text, only while it is edited */
  const [text, setText] = useState<string>();
  const isEditing = text !== undefined;

  if (isEditRequested && !isEditing) setText(candidate.text);

  useEffect(() => {
    if (!isEditRequested || !isEditing) return;
    focusEnd(textareaRef.current);
    updateState({ focusRequest: undefined });
  }, [isEditRequested, isEditing]);

  const canApply = !isEditing || !!text.trim();
  const apply = () => {
    if (!canApply) return;
    vscode.postMessage({ type: "translation.apply", keypath, locale, text });
    setText(undefined);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // while composing, the keys are for the input method
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      setText(undefined);
    } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      apply();
    }
  };

  return (
    <div className="mt-2 rounded-md border border-dashed p-2.5">
      <div className="flex gap-2">
        <Globe
          className={cn(
            "size-4 shrink-0 text-muted-foreground",
            isEditing ? "mt-2" : "mt-0.5",
          )}
        />
        {isEditing ? (
          <div className="min-w-0 grow">
            <AutoTextarea
              ref={textareaRef}
              aria-label={t("prompt.button_edit_end_apply")}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
            />
          </div>
        ) : (
          <span className="min-w-0 grow break-words whitespace-pre-wrap select-text">
            {candidate.text}
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 pl-6">
        <Button size="sm" disabled={!canApply} onClick={apply}>
          <Check />
          {t("prompt.button_apply")}
        </Button>
        {isEditing ? (
          <Button variant="ghost" size="sm" onClick={() => setText(undefined)}>
            {t("prompt.button_cancel")}
          </Button>
        ) : (
          <>
            <Button
              variant="soft"
              size="sm"
              onClick={() =>
                updateState({ activeLocale: locale, focusRequest: "candidate" })
              }
            >
              <Pencil />
              {t("prompt.button_edit_end_apply")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                vscode.postMessage({
                  type: "translation.discard",
                  keypath,
                  locale,
                })
              }
            >
              <X />
              {t("prompt.button_discard")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
