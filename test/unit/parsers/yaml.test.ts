import { describe, expect, it } from "vitest";

import { YamlParser } from "@/parsers/yaml";

/** The text each key points at: one character is left out on both sides. */
const getValues = (text: string) =>
  new YamlParser()
    .parseAST(text)
    .map(({ end, key, start }) => [key, text.slice(start - 1, end + 1)]);

describe("YamlParser.parseAST", () => {
  it("finds plain and quoted values", () => {
    expect(getValues("a: one\nb:\n  c: \"two\"\n  d: 'three'\n")).toEqual([
      ["a", "one"],
      ["b.c", '"two"'],
      ["b.d", "'three'"],
    ]);
  });

  it("uses the offsets of the file with CRLF", () => {
    expect(getValues("a: one\r\nb:\r\n  c: two\r\n")).toEqual([
      ["a", "one"],
      ["b.c", "two"],
    ]);
  });

  it("skips keys without a value, and flow maps", () => {
    expect(getValues("a:\nb: {c: d}\ne: f\n")).toEqual([["e", "f"]]);
  });
});
