import { describe, expect, it } from "vitest";

import type { EditorState } from "./editorState";
import { initialState } from "./editorState";
import { getKeyList, getStep, getView } from "./keyList";

const fileKeys = ["a", "b", "a"].map((key, index) => ({
  key,
  value: `Message ${key}`,
  missing: key === "b" ? 1 : 0,
  start: index,
  end: index,
  quoted: true,
}));

const getState = (changes: Partial<EditorState> = {}): EditorState => ({
  ...initialState,
  context: { filepath: "/file.ts", keys: fileKeys },
  allKeys: [
    { key: "a", value: "Message a", missing: 0 },
    { key: "b", value: "Message b", missing: 1 },
    { key: "other.title", value: "Hello World", missing: 2 },
  ],
  ...changes,
});

const open = (keypath: string, keyIndex: number): Partial<EditorState> => ({
  openKey: { keypath, records: {}, reviews: {} },
  keyIndex,
});

describe("getView", () => {
  it("shows the keys of the file when the open key is in it", () => {
    expect(getView(getState(open("b", 1)))).toBe("file");
    expect(getView(getState())).toBe("file");
  });

  it("shows all keys when the open key is not in the file", () => {
    expect(getView(getState(open("other.title", -1)))).toBe("all");
    expect(getView(getState({ context: {}, view: "file" }))).toBe("all");
  });

  it("shows what the user picked", () => {
    expect(getView(getState({ ...open("b", 1), view: "all" }))).toBe("all");
  });
});

describe("getKeyList", () => {
  it("finds every word in the key or the message", () => {
    const { items } = getKeyList(getState({ view: "all", query: "WORLD oth" }));
    expect(items.map(({ key }) => key)).toEqual(["other.title"]);
  });

  it("can show only the keys with missing messages", () => {
    const state = getState({ ...open("a", 2), isMissingOnly: true });
    const list = getKeyList(state);
    expect(list.items).toMatchObject([{ key: "b", index: 1 }]);
    expect(list.position).toBe(-1);
  });

  it("knows which usage of a key is open", () => {
    expect(getKeyList(getState(open("a", 2))).position).toBe(2);
  });
});

describe("getStep", () => {
  it("goes through the list", () => {
    const list = getKeyList(getState(open("b", 1)));
    expect(getStep(list, 1)?.index).toBe(2);
    expect(getStep(list, -1)?.index).toBe(0);
  });

  it("stops at the ends", () => {
    expect(getStep(getKeyList(getState(open("a", 2))), 1)).toBeUndefined();
    expect(getStep(getKeyList(getState(open("a", 0))), -1)).toBeUndefined();
  });

  it("starts with the first key when the open one is not in the list", () => {
    const list = getKeyList(getState({ ...open("c", -1), view: "file" }));
    expect(getStep(list, 1)?.index).toBe(0);
    expect(getStep(list, -1)?.index).toBe(2);
  });
});
