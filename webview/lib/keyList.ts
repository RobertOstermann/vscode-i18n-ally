import type { KeySummary } from "@/protocol/messages";

import type { EditorState, KeyView } from "./editorState";

export interface KeyItem extends KeySummary {
  id: string;
  /** The position in the open file, when the list is about that file */
  index?: number;
}

export interface KeyList {
  view: KeyView;
  /** The keys that match the search */
  items: KeyItem[];
  /** The open key in `items`, -1 when it is not one of them */
  position: number;
}

/** The list the user picked, or else the one that has the open key. */
export const getView = ({
  context,
  keyIndex,
  openKey,
  view,
}: EditorState): KeyView => {
  if (!context.keys?.length) return "all";
  return view ?? (openKey && keyIndex < 0 ? "all" : "file");
};

const matches = (query: string, { key, value = "" }: KeySummary) => {
  const text = `${key}\n${value}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};

/** The keys to show in the list, and to step through. */
export const getKeyList = (state: EditorState): KeyList => {
  const { allKeys, context, isMissingOnly, keyIndex, openKey, query } = state;
  const view = getView(state);

  const all: KeyItem[] =
    view === "file"
      ? (context.keys ?? []).map((key, index) => ({
          ...key,
          index,
          id: `${key.key}-${key.start}`,
        }))
      : allKeys.map((key) => ({ ...key, id: key.key }));

  const items = all.filter(
    (item) => (!isMissingOnly || item.missing > 0) && matches(query, item),
  );
  const position = items.findIndex(({ index, key }) =>
    index === undefined ? key === openKey?.keypath : index === keyIndex,
  );
  return { view, items, position };
};

/** The key before or after the open one. */
export const getStep = (
  { items, position }: KeyList,
  offset: 1 | -1,
): KeyItem | undefined => {
  if (position >= 0) return items[position + offset];
  return offset > 0 ? items[0] : items.at(-1);
};
