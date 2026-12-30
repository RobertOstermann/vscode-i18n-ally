import { describe, expect, it } from "vitest";

import { changeCase } from "@/utils/changeCase";

describe("changeCase", () => {
  it.each([
    ["ALL_CAPS", "HELLO_WORLD"],
    ["PascalCase", "HelloWorld"],
    ["camelCase", "helloWorld"],
    ["kebab-case", "hello-world"],
    ["snake_case", "hello_world"],
    ["default", "hello World"],
  ] as const)("%s", (style, expected) => {
    expect(changeCase("hello World", style)).toBe(expected);
  });
});
