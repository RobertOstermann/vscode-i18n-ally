import type { Range, TextDocument } from "vscode";
import { commands, Selection, TextEditorRevealType, window } from "vscode";

import type { ExtensionModule } from "@/modules";

import { Commands } from "./commands";

export async function goToRange(document: TextDocument, range: Range) {
  if (document && range) {
    const editor = await window.showTextDocument(document);
    editor.selection = new Selection(range.end, range.start);
    editor.revealRange(editor.selection, TextEditorRevealType.InCenter);
  }
}

export const gotoRangeModule: ExtensionModule = () => {
  return [commands.registerCommand(Commands.go_to_range, goToRange)];
};
