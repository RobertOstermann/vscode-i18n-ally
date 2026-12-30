import { describe, expect, it } from "vitest";

import { unicodeProgressBar } from "@/utils/unicodeProgressBar";

describe("unicodeProgressBar", () => {
  it("fills from left to right", () => {
    expect(unicodeProgressBar(0)).toMatch(/^░+$/);
    expect(unicodeProgressBar(100)).toMatch(/^█+$/);
  });
});
