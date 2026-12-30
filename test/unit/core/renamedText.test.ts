import { describe, expect, it } from "vitest";

import { getRenamedText, renameEntries } from "@/core/renamedText";

describe("getRenamedText", () => {
  it("replaces a full key", () => {
    expect(getRenamedText("home.title", "home.title", "home.name")).toBe(
      "home.name",
    );
  });

  it("only writes the end of a key in a scope", () => {
    expect(getRenamedText("title", "home.title", "home.name")).toBe("name");
    expect(getRenamedText("title", "home.title", "home.a.b")).toBe("a.b");
  });

  it("writes the full key when it leaves the scope", () => {
    expect(getRenamedText("title", "home.title", "about.title")).toBe(
      "about.title",
    );
  });

  it("keeps the delimiter of the namespace", () => {
    expect(getRenamedText("home:a.b", "home.a.b", "home.a.c")).toBe("home:a.c");
    expect(
      getRenamedText("pages/home:title", "pages.home.title", "pages.home.name"),
    ).toBe("pages/home:name");
    expect(getRenamedText("home:title", "home.title", "about.title")).toBe(
      "about.title",
    );
  });
});

describe("renameEntries", () => {
  it("moves a key and the keys inside of it", () => {
    const entries = { a: 1, "a.one": 2, "a[0]": 3, ab: 4, c: 5 };
    expect(renameEntries(entries, "a", "x.y")).toEqual({
      "x.y": 1,
      "x.y.one": 2,
      "x.y[0]": 3,
      ab: 4,
      c: 5,
    });
  });

  it("replaces what the new name had before", () => {
    expect(renameEntries({ a: 1, b: 2 }, "a", "b")).toEqual({ b: 1 });
  });

  it("supports a new name inside of the old one", () => {
    expect(renameEntries({ a: 1 }, "a", "a.title")).toEqual({ "a.title": 1 });
  });

  it("does nothing without entries for the key", () => {
    expect(renameEntries({ b: 1 }, "a", "b")).toBeUndefined();
    expect(renameEntries({ a: 1 }, "a", "a")).toBeUndefined();
  });
});
