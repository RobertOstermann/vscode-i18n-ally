import { Button } from "@webview/components/ui/Button";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { Check, Globe, Pencil, X } from "lucide-react";

import type { TranslationCandidate as Candidate } from "@/core/types";
import type { EditorRecord } from "@/protocol/messages";

/** A machine translation that is not applied yet. */
export const TranslationCandidate = ({
  candidate,
  record: { keypath, locale },
}: {
  candidate: Candidate;
  record: EditorRecord;
}) => {
  const t = useTranslate();
  const post = (type: "apply" | "discard" | "edit") =>
    vscode.postMessage({ type: `translation.${type}`, keypath, locale });

  return (
    <div className="mt-2 rounded-md border border-dashed p-2.5">
      <div className="flex gap-2">
        <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 grow break-words whitespace-pre-wrap select-text">
          {candidate.text}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 pl-6">
        <Button size="sm" onClick={() => post("apply")}>
          <Check />
          {t("prompt.button_apply")}
        </Button>
        <Button variant="soft" size="sm" onClick={() => post("edit")}>
          <Pencil />
          {t("prompt.button_edit_end_apply")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => post("discard")}>
          <X />
          {t("prompt.button_discard")}
        </Button>
      </div>
    </div>
  );
};
