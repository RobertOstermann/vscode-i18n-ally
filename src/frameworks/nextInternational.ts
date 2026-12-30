import type { TextDocument } from "vscode";

import type { KeyStyle } from "@/core/types";
import {
  detectScriptHardStrings,
  detectTemplateHardStrings,
} from "@/extraction/detect";
import type { LanguageId } from "@/utils/languageId";

import type { ScopeRange } from "./base";
import { Framework } from "./base";

export class NextInternationalFramework extends Framework {
  id = "next-international";
  display = "next-international";
  namespaceDelimiter = ".";
  preferredKeystyle?: KeyStyle = "flat";

  detection = {
    packageJSON: ["next-international"],
  };

  languageIds: LanguageId[] = [
    "javascript",
    "typescript",
    "javascriptreact",
    "typescriptreact",
  ];

  supportAutoExtraction = [
    "javascript",
    "typescript",
    "javascriptreact",
    "typescriptreact",
    "html",
  ];

  usageMatchRegex = [
    // Basic usage
    "[^\\w\\d]t\\(['\"`]({key})['\"`]",
    // Scoped usage
    "[^\\w\\d]scopedT\\(['\"`]({key})['\"`]",
  ];

  detectHardStrings(doc: TextDocument) {
    if (doc.languageId === "html")
      return detectTemplateHardStrings(doc.getText());

    return detectScriptHardStrings(doc.getText(), (path, recordIgnore) => {
      const { name } = path.get("callee").node;
      if (name === "t" || name === "scopedT") recordIgnore(path);
    });
  }

  refactorTemplates(keypath: string) {
    const keypaths = keypath.split(".").map((_, index, parts) => {
      return parts.slice(parts.length - index - 1).join(".");
    });
    return [
      ...keypaths.map((cur) => `{t('${cur}')}`),
      ...keypaths.map((cur) => `t('${cur}')`),
    ];
  }

  getScopeRange(document: TextDocument): ScopeRange[] | undefined {
    if (!this.languageIds.includes(document.languageId as any)) return;

    const ranges: ScopeRange[] = [];
    const text = document.getText();

    const useScopedTRegex =
      /const scopedT = useScopedI18n\(\s*(['"`](.*?)['"`])?/g;
    const scopes = [...text.matchAll(useScopedTRegex)];
    for (const [i, scope] of scopes.entries()) {
      const namespace = scope[2];
      if (!namespace) continue;

      const scopedText = text.slice(scope.index, scopes[i + 1]?.index);
      const scopedTRegex = /scopedT\([\n\s]*['"`](.*?)['"`]/g;
      for (const match of scopedText.matchAll(scopedTRegex)) {
        const start = scope.index + match.index;
        ranges.push({ start, end: start + match[0].length, namespace });
      }
    }

    return ranges;
  }
}
