import { Parser } from "htmlparser2";

import type { DetectionResult } from "@/core/types";
import {
  defaultDynamicExtractionsRules,
  defaultExtractionRules,
} from "@/extraction/rules";
import type { ExtractionRule } from "@/extraction/rules/base";
import { shouldExtract } from "@/extraction/shouldExtract";

import type { ExtractionHTMLOptions } from "./options";
import { shiftDetectionPosition } from "./utils";

const defaultOptions: Required<ExtractionHTMLOptions> = {
  attributes: ["title", "alt", "placeholder", "label", "aria-label"],
  ignoredTags: ["script", "style"],
  vBind: true,
  inlineText: true,
};

export function detect(
  input: string,
  rules: ExtractionRule[] = defaultExtractionRules,
  dynamicRules: ExtractionRule[] = defaultDynamicExtractionsRules,
  userOptions: ExtractionHTMLOptions = {},
  extractScripts?: (script: string, start: number) => DetectionResult[],
): DetectionResult[] {
  const {
    attributes: ATTRS,
    ignoredTags: IGNORED_TAGS,
    vBind: V_BIND,
    inlineText: INLINE_TEXT,
  } = { ...defaultOptions, ...userOptions };

  const detections: DetectionResult[] = [];

  // replace svelte inline function, #624
  input = input.replace(/<(.*?)={(.*?)}(.*?)>/g, '<$1="$2"$3>');

  let lastTag = "";
  let lastScriptIndex: number | null = null;
  const parser = new Parser(
    {
      onopentag(name, attrs) {
        lastTag = name;
        if (name === "script") lastScriptIndex = parser.endIndex + 1;

        if (IGNORED_TAGS.includes(name)) return;

        const extractable: { name: string; isDynamic: boolean }[] = [];
        for (const [name, value] of Object.entries(attrs)) {
          if (ATTRS.includes(name) && shouldExtract(value, rules))
            extractable.push({ name, isDynamic: false });
          else if (
            V_BIND &&
            ATTRS.some((n) => name === `:${n}` || name === `v-bind:${n}`) &&
            shouldExtract(value, dynamicRules)
          )
            extractable.push({ name, isDynamic: true });
        }
        if (!extractable.length) return;

        const tagStart = parser.startIndex;
        const tagEnd = parser.endIndex;
        const code = input.slice(tagStart, tagEnd);

        for (const { name, isDynamic } of extractable) {
          const match = code.match(
            new RegExp(`\\s${name}=(["'])([^\\1]*?)\\1`, "m"),
          );
          if (!match) continue;

          const fullStart = tagStart + match.index! + 1;
          const fullEnd = fullStart + match[0].length - 1;
          const fullText = input.slice(fullStart, fullEnd);
          const start = fullStart + name.length + 2; // ="
          const end = fullEnd - 1; // "
          const text = input.slice(start, end);

          detections.push({
            text,
            start,
            end,
            isDynamic,
            fullStart,
            fullEnd,
            fullText,
            source: "html-attribute",
          });
        }
      },
      onclosetag(name) {
        if (name !== "script" || lastScriptIndex === null) return;
        const start = lastScriptIndex;
        const fullText = input.slice(start, parser.startIndex);
        if (extractScripts)
          detections.push(
            ...shiftDetectionPosition(extractScripts(fullText, start), start),
          );
        lastScriptIndex = null;
      },
      ontext(fullText) {
        if (!INLINE_TEXT || lastScriptIndex !== null) return;
        if (IGNORED_TAGS.includes(lastTag)) return;

        const start = parser.startIndex;
        const end = parser.endIndex + 1;

        const text = fullText
          .split("\n")
          .map((i) => i.trim())
          .filter(Boolean)
          .join(" ");

        if (!shouldExtract(text, rules)) return;

        detections.push({
          text: fullText,
          fullText,
          start,
          end,
          source: "html-inline",
        });
      },
    },
    {
      xmlMode: true,
      lowerCaseTags: false,
      lowerCaseAttributeNames: false,
      recognizeSelfClosing: true,
    },
  );

  parser.parseComplete(input);

  return detections;
}
