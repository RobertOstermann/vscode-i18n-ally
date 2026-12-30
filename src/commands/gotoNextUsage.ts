import { commands, Range, window } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { KeyDetector } from "@/core/keyDetector";
import type { ExtensionModule } from "@/modules";
import { EditorPanel } from "@/webview/panel";

import { Commands } from "./commands";
import { goToRange } from "./gotoRange";

function getCurrentUsagePos() {
  const editor = window.activeTextEditor;
  const document = editor?.document;
  if (!editor || !document) return;

  const usages = KeyDetector.getUsages(document, CurrentFile.loader);
  if (!usages?.keys.length) return;

  const current = document.offsetAt(editor.selection.start);

  // the last key that starts before the cursor, -1 when it is before all keys
  const index = usages.keys.findLastIndex(({ start }) => start <= current);

  return { index, usages, document };
}

/** The position in the list of usages, wrapping around. */
export function getUsageIndex(index: number, offset: 1 | -1, length: number) {
  // before the first key, the previous one is the last
  if (index < 0 && offset < 0) return length - 1;
  return (index + offset + length) % length;
}

/**
 * Go to the usage that is `offset` usages away from the cursor, wrapping
 * around.
 */
function goToUsage(offset: 1 | -1) {
  const result = getCurrentUsagePos();
  if (!result) return;

  const { index, usages, document } = result;
  const { length } = usages.keys;

  const keyIndex = getUsageIndex(index, offset, length);
  const key = usages.keys[keyIndex];
  if (!key) return;

  if (EditorPanel.currentPanel) {
    EditorPanel.currentPanel.navigateKey({
      keyIndex,
      filepath: document.uri.fsPath,
      ...key,
      key: usages.namespace ? `${usages.namespace}.${key.key}` : key.key,
    });
  } else {
    const range = new Range(
      document.positionAt(key.start),
      document.positionAt(key.end),
    );
    goToRange(document, range);
  }
}

export const gotoNextUsageModule: ExtensionModule = () => {
  return [
    commands.registerCommand(Commands.go_to_next_usage, () => goToUsage(1)),
    commands.registerCommand(Commands.go_to_prev_usage, () => goToUsage(-1)),
  ];
};
