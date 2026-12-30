import { Config } from "@/core/config";

import { detect as detectBabel } from "./parsers/babel";
import { detect as detectHtml } from "./parsers/html";
import {
  defaultDynamicExtractionsRules,
  defaultExtractionRules,
} from "./rules";
import type { ExtractionRule } from "./rules/base";

type CustomCallExpression = Parameters<typeof detectBabel>[4];

/** Detect hard strings in JavaScript / TypeScript, with the user's options. */
export function detectScriptHardStrings(
  text: string,
  customCallExpression?: CustomCallExpression,
) {
  return detectBabel(
    text,
    defaultExtractionRules,
    defaultDynamicExtractionsRules,
    Config.extractParserBabelOptions,
    customCallExpression,
  );
}

/**
 * Detect hard strings in HTML-like templates and their `<script>` tags, with
 * the user's options.
 */
export function detectTemplateHardStrings(
  text: string,
  rules: ExtractionRule[] = defaultExtractionRules,
) {
  return detectHtml(
    text,
    rules,
    defaultDynamicExtractionsRules,
    Config.extractParserHTMLOptions,
    (script) => detectScriptHardStrings(script),
  );
}
