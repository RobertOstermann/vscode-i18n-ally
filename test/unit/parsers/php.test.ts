import { describe, expect, it } from "vitest";

import { PhpParser } from "@/parsers/php";

describe("PhpParser", () => {
  it("reads the returned array", async () => {
    const text = "<?php\nreturn ['a' => 'b', 'c' => array('d' => 'e')];\n";
    expect(await new PhpParser().parse(text)).toEqual({
      a: "b",
      c: { d: "e" },
    });
  });
});
