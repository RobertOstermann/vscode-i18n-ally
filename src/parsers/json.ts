// @ts-ignore
import JsonMap from "json-source-map";
import sortedStringify from "json-stable-stringify";

import type { KeyInDocument } from "@/core/types";

import { Parser } from "./base";

export class JsonParser extends Parser {
  id = "json";

  constructor() {
    super(["json"], "json");
  }

  async parse(text: string) {
    if (!text || !text.trim()) return {};
    return JSON.parse(text);
  }

  async dump(
    object: object,
    sort: boolean,
    compare: ((x: string, y: string) => number) | undefined,
  ) {
    const indent =
      this.options.tab === "\t" ? this.options.tab : this.options.indent;

    const text = sort
      ? sortedStringify(object, {
          space: indent,
          cmp: compare ? (a, b) => compare(a.key, b.key) : undefined,
        })
      : JSON.stringify(object, null, indent);
    return `${text}\n`;
  }

  annotationSupported = true;
  annotationLanguageIds = ["json"];

  parseAST(text: string) {
    if (!text || !text.trim()) return [];

    let pointers: Record<string, any>;
    try {
      ({ pointers } = JsonMap.parse(text));
    } catch {
      // not valid at the moment, for example while someone is typing
      return [];
    }

    return Object.entries(pointers)
      .filter(([pointer]) => pointer)
      .map(([pointer, position]): KeyInDocument => {
        return {
          quoted: true,
          line: position.key?.line,
          start: position.value.pos + 1,
          end: position.valueEnd.pos - 1,
          // https://tools.ietf.org/html/rfc6901
          key: pointer
            .slice(1)
            .replace(/\//g, ".")
            .replace(/~1/g, "/")
            .replace(/~0/g, "~"),
        };
      });
  }
}
