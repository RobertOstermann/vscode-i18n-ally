import * as YAML from "js-yaml";
import { isNil } from "lodash";
import type { Scalar } from "yaml";
import { isMap, isScalar, isSeq, parseAllDocuments } from "yaml";

import { Config } from "@/core/config";
import type { KeyInDocument } from "@/core/types";

import { Parser } from "./base";

export class YamlParser extends Parser {
  id = "yaml";

  constructor() {
    super(["yaml"], "ya?ml");
  }

  async parse(text: string) {
    return YAML.load(text, Config.parserOptions?.yaml?.load) as object;
  }

  async dump(
    object: object,
    sort: boolean,
    compare: ((x: string, y: string) => number) | undefined,
  ) {
    object = JSON.parse(JSON.stringify(object));
    return YAML.dump(object, {
      indent: this.options.indent,
      sortKeys: sort ? (compare ?? true) : false,
      ...Config.parserOptions?.yaml?.dump,
    });
  }

  annotationSupported = true;
  annotationLanguageIds = ["yaml"];

  parseAST(text: string) {
    const [doc] = parseAllDocuments(text, { keepSourceTokens: true });
    return doc && "contents" in doc ? findKeys(doc.contents) : [];
  }
}

/**
 * Offsets of a scalar value: inside of the quotes, or of the content after the
 * header of a block scalar.
 */
function getValueRange({ range, srcToken }: Scalar) {
  // `key:` without a value has no token
  if (!range || !srcToken) return;
  const [start, end] = range;

  if (srcToken.type === "block-scalar") {
    const header = srcToken.props.at(-1);
    const headerEnd =
      header && "source" in header
        ? header.offset + header.source.length
        : start;
    return { start: headerEnd, end };
  }

  return { start, end };
}

/** Only finds the keys of block maps, not the ones of `{ flow: maps }`. */
function findKeys(node: unknown, path: string[] = []): KeyInDocument[] {
  if (isSeq(node) && !node.flow)
    return node.items.flatMap((item) => findKeys(item, path));
  if (!isMap(node) || node.flow) return [];

  return node.items.flatMap(({ key, value }) => {
    if (isNil(key)) return [];
    const keypath = [...path, String(key)];
    if (!isScalar(value)) return findKeys(value, keypath);

    const range = getValueRange(value);
    if (!range) return [];
    return [
      {
        start: range.start + 1,
        end: range.end - 1,
        key: keypath.join("."),
        quoted: true,
      },
    ];
  });
}
