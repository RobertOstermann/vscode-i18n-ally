import { describe, expect, it } from "vitest";

import { formatMessage, formatTimeAgo, getLocaleName } from "./format";

describe("formatMessage", () => {
  it("fills in the placeholders", () => {
    expect(formatMessage("{0} of {1}, {2}", [0, "b"])).toBe("0 of b, {2}");
  });
});

describe("getLocaleName", () => {
  it("returns the name of a locale", () => {
    expect(getLocaleName("de", "en")).toBe("German");
    expect(getLocaleName("de", "de")).toBe("Deutsch");
    expect(getLocaleName("pt_BR", "en")).toBe("Brazilian Portuguese");
  });

  it("accepts names that are not a locale", () => {
    expect(getLocaleName("my locale", "en")).toBeUndefined();
    expect(getLocaleName("qx", "en")).toBeUndefined();
  });
});

describe("formatTimeAgo", () => {
  const now = Date.parse("2026-01-10T12:00:00Z");

  it("uses the largest unit that fits", () => {
    expect(formatTimeAgo("2026-01-08T12:00:00Z", "en", now)).toBe("2 days ago");
    expect(formatTimeAgo("2026-01-10T11:58:00Z", "en", now)).toBe(
      "2 minutes ago",
    );
    expect(formatTimeAgo("2026-01-10T11:59:50Z", "en", now)).toBe("now");
  });

  it("ignores what is not a time", () => {
    expect(formatTimeAgo("", "en", now)).toBe("");
  });
});
