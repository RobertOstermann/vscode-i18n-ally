import { Button } from "@webview/components/ui/Button";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { CheckCheck, Globe, Pencil } from "lucide-react";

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
    <div className="flex items-center gap-2 rounded-b-md bg-foreground/4 px-2 py-1 text-xs">
      <Globe className="mx-2 size-4 shrink-0 opacity-60" />
      <span className="grow italic select-text">{candidate.text}</span>
      <Button variant="ghost" size="sm" onClick={() => post("discard")}>
        {t("prompt.button_discard")}
      </Button>
      <Button variant="soft" size="sm" onClick={() => post("edit")}>
        <Pencil />
        {t("prompt.button_edit_end_apply")}
      </Button>
      <Button variant="soft" size="sm" onClick={() => post("apply")}>
        <CheckCheck />
        {t("prompt.button_apply")}
      </Button>
    </div>
  );
};
