import { describe, expect, it } from "vitest";

import { JsonParser } from "@/parsers/json";

describe("JsonParser.parseAST", () => {
  const getKeys = (value: object) =>
    new JsonParser().parseAST(JSON.stringify(value)).map(({ key }) => key);

  it("supports arrays", () => {
    expect(getKeys({ a: ["x"], b: "y" })).toEqual(["a", "a.0", "b"]);
  });

  it("finds nothing while the file is not valid", () => {
    expect(new JsonParser().parseAST('{ "a": ')).toEqual([]);
  });

  it("unescapes keys", () => {
    expect(getKeys({ "~1": "x", "a/b": "y" })).toEqual(["~1", "a/b"]);
  });
});
