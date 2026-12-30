import type { ExtensionModule } from "@/modules";

import { configLanguagesModule } from "./configLanguages";
import { configLocalePathsModule } from "./configLocalePaths";
import { deeplModule } from "./deepl";
import { detectHardStringsModule } from "./detectHardStrings";
import { extractStringModule } from "./extractString";
import { extractStringBulkModule } from "./extractStringBulk";
import { gotoNextUsageModule } from "./gotoNextUsage";
import { gotoRangeModule } from "./gotoRange";
import { helpModule } from "./help";
import { keyManipulationsModule } from "./keyManipulations";
import { openEditorModule } from "./openEditor";
import { refreshUsageReportModule } from "./refreshUsageReport";
import { reviewModule } from "./review";

export const commandsModule: ExtensionModule = (ctx) => {
  return [
    configLocalePathsModule(ctx),
    configLanguagesModule(ctx),
    keyManipulationsModule(ctx),
    extractStringModule(ctx),
    detectHardStringsModule(ctx),
    extractStringBulkModule(ctx),
    helpModule(ctx),
    refreshUsageReportModule(ctx),
    openEditorModule(ctx),
    reviewModule(ctx),
    deeplModule(ctx),
    gotoRangeModule(ctx),
    gotoNextUsageModule(ctx),
  ].flat();
};
