import { Button } from "@webview/components/ui/Button";
import { goToKey, useEditorState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import { cn } from "cn";
import { ChevronLeft, ChevronRight, Globe, Menu, Pencil } from "lucide-react";
import { useState } from "react";

import type { OpenKeyData } from "@/protocol/messages";

import { RecordEditor } from "./RecordEditor";
import { Sidebar } from "./Sidebar";

/** Shows the messages of a key in every locale. */
export const KeyEditor = ({ data }: { data: OpenKeyData }) => {
  const t = useTranslate();
  const { activeLocale, config, context, keyIndex } = useEditorState();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const { keypath, reviews } = data;
  const keys = context.keys ?? [];
  const records = config.locales
    .filter((locale) => !config.ignoredLocales.includes(locale))
    .flatMap((locale) => data.records[locale] ?? []);
  const emptyLocales = records
    .filter(
      ({ locale, readonly, value }) =>
        !readonly &&
        !value &&
        !reviews.locales?.[locale]?.translation_candidate,
    )
    .map(({ locale }) => locale);

  return (
    <div className="flex">
      {isSidebarOpen && keys.length > 0 && (
        <Sidebar keys={keys} keyIndex={keyIndex} />
      )}

      <div className="min-w-0 grow">
        <div className="p-3">
          {keys.length > 0 && (
            <div className="mb-4 flex gap-2">
              <Button
                variant="soft"
                size="sm"
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              >
                <Menu />
              </Button>
              <Button
                variant="soft"
                size="sm"
                disabled={keyIndex <= 0}
                onClick={() => goToKey(keyIndex - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="soft"
                size="sm"
                disabled={keyIndex >= keys.length - 1}
                onClick={() => goToKey(keyIndex + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          )}

          <div className="flex items-center gap-1 pr-28 font-mono opacity-80">
            <span className="break-all select-text">&quot;{keypath}&quot;</span>
            <Button
              variant="ghost"
              size="sm"
              className="px-1.5 opacity-50 hover:opacity-100"
              onClick={() =>
                vscode.postMessage({ type: "rename-key", keypath })
              }
            >
              <Pencil />
            </Button>
          </div>

          <button
            type="button"
            className={cn(
              "my-1 min-w-24 rounded-md p-1.5 text-left outline-none hover:bg-foreground/10 focus-visible:ring-1 focus-visible:ring-ring",
              !reviews.description && "italic opacity-50",
            )}
            onClick={() =>
              vscode.postMessage({ type: "review.description", keypath })
            }
          >
            {reviews.description || t("editor.add_description")}
          </button>

          {emptyLocales.length > 0 && (
            <div>
              <Button
                variant="soft"
                size="sm"
                onClick={() =>
                  vscode.postMessage({
                    type: "translate",
                    data: { keypath, locales: emptyLocales },
                  })
                }
              >
                <Globe />
                {t("editor.translate_all_missing")} ({emptyLocales.length})
              </Button>
            </div>
          )}
        </div>

        {records.map((record) => (
          <RecordEditor
            // a draft belongs to one key
            key={`${keypath}:${record.locale}`}
            isActive={activeLocale === record.locale}
            record={record}
            review={reviews.locales?.[record.locale]}
          />
        ))}
      </div>
    </div>
  );
};
