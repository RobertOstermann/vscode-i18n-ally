import { IconButton } from "@webview/components/ui/IconButton";
import type { KeyList } from "@webview/lib/keyList";
import { getStep } from "@webview/lib/keyList";
import { openStep, updateState, useEditorState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { vscode } from "@webview/lib/vscode";
import {
  ChevronDown,
  ChevronUp,
  PanelLeft,
  RefreshCw,
  Settings,
} from "lucide-react";

/** Steps through the keys, and has what is not about a key. */
export const Toolbar = ({ list }: { list: KeyList }) => {
  const t = useTranslate();
  const { config, isSidebarOpen } = useEditorState();
  const { items, position } = list;

  return (
    <header className="flex shrink-0 items-center gap-0.5 border-b px-2 py-1">
      <IconButton
        label={t("editor.toggle_keys")}
        aria-pressed={isSidebarOpen}
        onClick={() => updateState({ isSidebarOpen: !isSidebarOpen })}
      >
        <PanelLeft />
      </IconButton>
      <IconButton
        label={t("editor.previous_key")}
        tooltip={`${t("editor.previous_key")} (Alt+↑)`}
        disabled={!getStep(list, -1)}
        onClick={() => openStep(-1)}
      >
        <ChevronUp />
      </IconButton>
      <IconButton
        label={t("editor.next_key")}
        tooltip={`${t("editor.next_key")} (Alt+↓)`}
        disabled={!getStep(list, 1)}
        onClick={() => openStep(1)}
      >
        <ChevronDown />
      </IconButton>
      <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
        {position < 0 ? "–" : position + 1} / {items.length}
      </span>

      <span className="grow" />

      {config.debug && (
        <IconButton
          label={t("editor.refresh")}
          onClick={() => vscode.postMessage({ type: "webview.refresh" })}
        >
          <RefreshCw />
        </IconButton>
      )}
      <IconButton
        label={t("editor.settings")}
        onClick={() => vscode.postMessage({ type: "open-builtin-settings" })}
      >
        <Settings />
      </IconButton>
    </header>
  );
};
