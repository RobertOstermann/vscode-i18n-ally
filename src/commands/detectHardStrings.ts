import { commands, window } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { i18n } from "@/i18n";
import type { ExtensionModule } from "@/modules";

import { Commands } from "./commands";

/** Marks the hard-coded strings of the open file, and shows them in the view. */
async function detectInCurrentFile() {
  // it warns when the language is not supported
  const strings = await CurrentFile.detectHardStrings(true);
  if (!strings) return;

  if (strings.length) await commands.executeCommand(Commands.show_hard_strings);
  else window.showInformationMessage(i18n.t("prompt.no_hard_strings"));
}

export const detectHardStringsModule: ExtensionModule = () => {
  return [
    commands.registerCommand(Commands.detect_hard_strings, detectInCurrentFile),
  ];
};
