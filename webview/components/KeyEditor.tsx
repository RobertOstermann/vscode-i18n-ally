import { AutoTextarea } from "@webview/components/ui/AutoTextarea";
import { Button } from "@webview/components/ui/Button";
import { IconButton } from "@webview/components/ui/IconButton";
import { useEditorState } from "@webview/lib/store";
import { useDraft } from "@webview/lib/useDraft";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { Copy, Globe, Pencil } from "lucide-react";

import type { EditorRecord, OpenKeyData } from "@/protocol/messages";

import { RecordEditor } from "./RecordEditor";

/** Shows the messages of a key in every locale. */
export const KeyEditor = ({ data }: { data: OpenKeyData }) => {
  const t = useTranslate();
  const { activeLocale, config, translating } = useEditorState();

  const { keypath, reviews } = data;
  const description = useDraft(reviews.description ?? "", (text) =>
    vscode.postMessage({
      type: "review.description",
      keypath,
      description: text.trim(),
    }),
  );

  const { sourceLanguage } = config;
  const records = config.locales
    .filter((locale) => !config.ignoredLocales.includes(locale))
    .flatMap((locale) => data.records[locale] ?? []);
  const translated = records.filter(({ value }) => value).length;
  const isTranslating = (record: EditorRecord) =>
    translating.some(
      (i) => i.keypath === record.keypath && i.locale === record.locale,
    );

  const canTranslate =
    config.translateWithoutSource || !!data.records[sourceLanguage]?.value;
  const missingLocales = records
    .filter(
      (record) =>
        !record.readonly &&
        !record.value &&
        record.locale !== sourceLanguage &&
        !isTranslating(record) &&
        !reviews.locales?.[record.locale]?.translation_candidate,
    )
    .map(({ locale }) => locale);

  return (
    <div className="mx-auto max-w-4xl p-4">
      <div className="flex items-start gap-1">
        <h1 className="min-w-0 py-1 font-mono text-[1.1em] font-semibold break-all select-text">
          {keypath}
        </h1>
        <IconButton
          label={t("command.copy_key")}
          onClick={() => vscode.postMessage({ type: "copy-key", keypath })}
        >
          <Copy />
        </IconButton>
        <IconButton
          label={t("command.rename_key")}
          onClick={() => vscode.postMessage({ type: "rename-key", keypath })}
        >
          <Pencil />
        </IconButton>
      </div>

      <AutoTextarea
        className="-ml-2.5 border-transparent bg-transparent hover:bg-input"
        aria-label={t("editor.add_description")}
        placeholder={t("editor.add_description")}
        {...description.fieldProps}
      />

      <div className="mt-2 mb-4 flex min-h-7 flex-wrap items-center gap-x-3 gap-y-2">
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-success"
            style={{
              width: `${records.length ? (translated / records.length) * 100 : 0}%`,
            }}
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {t("editor.progress", translated, records.length)}
        </span>
        {missingLocales.length > 0 && (
          <span
            className="ml-auto"
            title={canTranslate ? undefined : t("editor.no_source")}
          >
            <Button
              size="sm"
              disabled={!canTranslate}
              onClick={() =>
                vscode.postMessage({
                  type: "translate",
                  data: { keypath, locales: missingLocales },
                })
              }
            >
              <Globe />
              {t("editor.translate_all_missing")} ({missingLocales.length})
            </Button>
          </span>
        )}
      </div>

      <div className="space-y-3">
        {records.map((record) => (
          <RecordEditor
            key={record.locale}
            canTranslate={canTranslate}
            isActive={activeLocale === record.locale}
            isTranslating={isTranslating(record)}
            record={record}
            review={reviews.locales?.[record.locale]}
          />
        ))}
      </div>
    </div>
  );
};
