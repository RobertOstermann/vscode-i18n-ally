import type { ExtensionModule } from "@/modules";

import { annotationModule } from "./annotation";
import { completionModule } from "./completion";
import { definitionModule } from "./definition";
import { extractModule } from "./extract";
import { problemsModule } from "./problems";
import { refactorModule } from "./refactor";
import { referenceModule } from "./reference";
import { reviewCommentsModule } from "./reviewComments";
import { statusBarModule } from "./statusBar";

export const editorModule: ExtensionModule = (ctx) => {
  return [
    annotationModule(ctx),
    completionModule(ctx),
    extractModule(ctx),
    refactorModule(ctx),
    definitionModule(ctx),
    problemsModule(ctx),
    referenceModule(ctx),
    statusBarModule(ctx),
    reviewCommentsModule(ctx),
  ].flat();
};
