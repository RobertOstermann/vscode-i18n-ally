import { commands } from "vscode";

import { Analyst } from "@/core/analyst";
import type { ExtensionModule } from "@/modules";

import { Commands } from "./commands";

export const refreshUsageReportModule: ExtensionModule = () => {
  return [
    commands.registerCommand(Commands.refresh_usage, async () => {
      await Analyst.analyzeUsage(false);
    }),
  ];
};
