import { parse } from "@babel/parser";
// @ts-ignore
import traverse from "@babel/traverse";
import { isNil } from "lodash";

import type { DetectionResult } from "@/core/types";
import {
  defaultDynamicExtractionsRules,
  defaultExtractionRules,
} from "@/extraction/rules";
import type { ExtractionRule } from "@/extraction/rules/base";
import { shouldExtract } from "@/extraction/shouldExtract";

import type { ExtractionBabelOptions } from "./options";

const defaultOptions: Required<ExtractionBabelOptions> = {
  ignoredJSXAttributes: [
    "class",
    "className",
    "key",
    "style",
    "ref",
    "onClick",
  ],
};

export function detect(
  input: string,
  rules: ExtractionRule[] = defaultExtractionRules,
  dynamicRules: ExtractionRule[] = defaultDynamicExtractionsRules,
  userOptions: ExtractionBabelOptions = {},
  customCallExpression?: (path: any, recordIgnore: (path: any) => void) => void,
) {
  const { ignoredJSXAttributes } = { ...defaultOptions, ...userOptions };

  const detections: DetectionResult[] = [];

  const ast = parse(input, {
    sourceType: "unambiguous",
    plugins: ["jsx", "typescript", "decorators-legacy"],
  });

  const ignores: [number, number][] = [];

  function handlePath(path: any, type: DetectionResult["source"]) {
    const fullStart = path?.node?.start;
    const fullEnd = path?.node?.end;

    if (isNil(fullStart) || isNil(fullEnd)) return;

    if (isIgnored(fullStart, fullEnd)) return;

    const quoted = type !== "jsx-text";
    const fullText = input.slice(fullStart, fullEnd);

    const text = quoted ? fullText.slice(1, -1) : fullText;

    if (type === "js-template" && !shouldExtract(text, dynamicRules)) return;
    if (!shouldExtract(text, rules)) return;

    detections.push({
      fullEnd,
      fullStart,
      fullText,
      start: fullStart,
      end: fullEnd,
      text,
      source: type,
    });
  }

  function recordIgnore(path: any) {
    const fullStart = path?.node?.start ?? path?.start;
    const fullEnd = path?.node?.end ?? path?.end;

    if (isNil(fullStart) || isNil(fullEnd)) return;

    ignores.push([fullStart, fullEnd]);
  }

  function isIgnored(start: number, end: number) {
    return ignores.some(
      ([s, e]) => (s <= start && start <= e) || (s <= end && end <= e),
    );
  }

  traverse(ast, {
    StringLiteral(path: any) {
      handlePath(path, "js-string");
    },
    TemplateLiteral(path: any) {
      handlePath(path, "js-template");
    },
    JSXText(path: any) {
      handlePath(path, "jsx-text");
    },
    // scan for jsx attributes
    JSXElement(path: any) {
      path?.node?.openingElement?.attributes?.forEach((i: any) => {
        if (ignoredJSXAttributes.includes(i?.name?.name)) recordIgnore(i);
      });
    },
    // ignore `console.xxx`
    CallExpression(path: any) {
      customCallExpression?.(path, recordIgnore);
      const callee = path.get("callee");
      if (!callee.isMemberExpression()) return;
      if (isGlobalConsoleId(callee.get("object"))) recordIgnore(path);
    },
  });

  return detections;
}

function isGlobalConsoleId(id: any) {
  const name = "console";
  return (
    id.isIdentifier({ name }) &&
    !id.scope.getBinding(name) &&
    id.scope.hasGlobal(name)
  );
}
