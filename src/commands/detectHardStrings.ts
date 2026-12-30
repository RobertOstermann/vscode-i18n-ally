import { commands } from "vscode";

import { detectHardStrings } from "@/core/hardStrings";
import type { ExtensionModule } from "@/modules";

import { Commands } from "./commands";

export const detectHardStringsModule: ExtensionModule = () => {
  return [
    commands.registerCommand(Commands.detect_hard_strings, detectHardStrings),
  ];
};
