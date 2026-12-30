import { commands, Range, window } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { KeyDetector } from "@/core/keyDetector";
import type { KeyInDocument } from "@/core/types";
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

  function getDiff(i: KeyInDocument) {
    const diff = current - i.start;
    if (diff < 0) return Infinity;
    return diff;
  }

  const last = Array.from(usages.keys).sort(
    (a, b) => getDiff(a) - getDiff(b),
  )[0];

  if (!last) return;

  const index = usages.keys.indexOf(last);

  return { index, usages, document };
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

  const keyIndex = (index + offset + length) % length;
  const key = usages.keys[keyIndex];
  if (!key) return;

  if (EditorPanel.currentPanel) {
    EditorPanel.currentPanel.navigateKey({
      keyIndex,
      filepath: document.uri.fsPath,
      ...key,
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
