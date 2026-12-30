import { describe, expect, it } from "vitest";

import { getUsageIndex } from "@/commands/gotoNextUsage";

describe("getUsageIndex", () => {
  it("wraps around", () => {
    expect(getUsageIndex(0, 1, 3)).toBe(1);
    expect(getUsageIndex(2, 1, 3)).toBe(0);
    expect(getUsageIndex(0, -1, 3)).toBe(2);
  });

  it("starts at the ends when the cursor is before every key", () => {
    expect(getUsageIndex(-1, 1, 3)).toBe(0);
    expect(getUsageIndex(-1, -1, 3)).toBe(2);
  });
});
