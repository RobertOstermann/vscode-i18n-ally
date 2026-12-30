import { describe, expect, it } from "vitest";

import type { HostMessage } from "@/protocol/messages";

import type { EditorState } from "./editorState";
import { getNavigateData, initialState, reduceMessage } from "./editorState";

const open = (keypath: string, keyIndex?: number): HostMessage => ({
  type: "route",
  route: "open-key",
  data: { keypath, keyIndex, records: {}, reviews: {} },
});

/** A file that uses the key `a` twice. */
const context: HostMessage = {
  type: "context",
  data: {
    filepath: "/file.ts",
    keys: ["a", "b", "a"].map((key, index) => ({
      key,
      start: index,
      end: index,
      quoted: true,
      missing: 0,
    })),
  },
};

const run = (...messages: HostMessage[]): EditorState =>
  messages.reduce(reduceMessage, initialState);

describe("reduceMessage", () => {
  it("finds the open key in the file", () => {
    expect(run(open("b"), context).keyIndex).toBe(1);
    expect(run(open("c"), context).keyIndex).toBe(-1);
  });

  it("opens the key the extension asks for", () => {
    expect(run(open("a", 2), context).keyIndex).toBe(2);
  });

  it("stays at the same usage when the messages change", () => {
    expect(run(open("a", 2), context, open("a"), context).keyIndex).toBe(2);
  });

  it("asks for the focus until the message has it", () => {
    const edit = open("a");
    if (edit.type === "route") edit.data.editing = "candidate";
    expect(run(open("a")).focusRequest).toBeUndefined();
    // the key is sent again when the locale files load
    expect(run(edit, open("a")).focusRequest).toBe("candidate");
    expect(run(edit, open("b")).focusRequest).toBeUndefined();
  });

  it("keeps the active locale when another key opens", () => {
    const first = open("a");
    if (first.type === "route") first.data.locale = "de";
    expect(run(first, open("b")).activeLocale).toBe("de");
  });
});

describe("getNavigateData", () => {
  it("returns the key in the file", () => {
    const state = run(open("b"), context);
    expect(getNavigateData(state, 1)).toMatchObject({
      filepath: "/file.ts",
      key: "b",
      keyIndex: 1,
    });
    expect(getNavigateData(state, 5)).toBeUndefined();
  });
});
