import type { TextDocument } from "vscode";

import {
  detectScriptHardStrings,
  detectTemplateHardStrings,
} from "@/extraction/detect";
import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class GeneralFramework extends Framework {
  id = "general";
  display = "General";

  detection = {
    packageJSON: () => true,
  };

  languageIds: LanguageId[] = [
    "javascript",
    "typescript",
    "javascriptreact",
    "typescriptreact",
    "html",
  ];

  refactorTemplates(keypath: string, args: string[] = []) {
    let params = `'${keypath}'`;
    if (args.length) params += `, [${args.join(", ")}]`;
    return [`$t(${params})`, keypath];
  }

  usageMatchRegex = [];

  supportAutoExtraction = [
    "javascript",
    "typescript",
    "javascriptreact",
    "typescriptreact",
    "html",
  ];

  detectHardStrings(doc: TextDocument) {
    return doc.languageId === "html"
      ? detectTemplateHardStrings(doc.getText())
      : detectScriptHardStrings(doc.getText());
  }
}
