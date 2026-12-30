import { useSyncExternalStore } from "react";

import type { HostMessage } from "@/protocol/messages";

import type { EditorState } from "./editorState";
import { getNavigateData, initialState, reduceMessage } from "./editorState";
import type { KeyItem } from "./keyList";
import { getKeyList, getStep } from "./keyList";
import { vscode } from "./vscode";

/** Below this width there is no room for the list next to the messages. */
const NARROW_WIDTH = 640;

const isNarrow = () => window.innerWidth < NARROW_WIDTH;

let state: EditorState = {
  ...initialState,
  ...(vscode.getState() as Partial<EditorState> | undefined),
  ready: false,
};

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const setState = (next: EditorState) => {
  if (next === state) return;
  state = next;
  // for when VS Code restores the page, the extension sends the lists again
  vscode.setState({ ...state, allKeys: [], translating: [] });
  for (const listener of listeners) listener();
};

export const useEditorState = () =>
  useSyncExternalStore(subscribe, () => state);

/** Changes what only the page knows about. */
export const updateState = (
  changes: Partial<
    Pick<
      EditorState,
      | "activeLocale"
      | "isFocusRequested"
      | "isMissingOnly"
      | "isSidebarOpen"
      | "query"
      | "view"
    >
  >,
) => {
  setState({ ...state, ...changes });
};

/** Opens a key of the file next to the editor, and selects it in the file. */
const goToKey = (index: number) => {
  const data = getNavigateData(state, index);
  if (!data || index === state.keyIndex) return;
  setState({ ...state, keyIndex: index });
  vscode.postMessage({ type: "navigate-key", data });
};

/** Opens a key of the list. */
export const openItem = ({ index, key }: KeyItem) => {
  // saves the message that is being edited, before it is gone
  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur();

  if (index === undefined)
    vscode.postMessage({ type: "open-key", keypath: key });
  else goToKey(index);

  if (isNarrow()) updateState({ isSidebarOpen: false });
};

/** Opens the next or the previous key of the list. */
export const openStep = (offset: 1 | -1) => {
  const item = getStep(getKeyList(state), offset);
  if (item) openItem(item);
};

/** Starts to listen to the extension. */
export const connect = () => {
  window.addEventListener("message", (event: MessageEvent<HostMessage>) => {
    const previous = state;
    setState(reduceMessage(state, event.data));

    // the list takes all the room, which the first key and an edit need
    if (
      isNarrow() &&
      state.openKey &&
      (!previous.openKey || state.isFocusRequested)
    )
      updateState({ isSidebarOpen: false });

    // The extension opened another key of the file: select it there as well
    const isRequested =
      previous.requestedKeyIndex !== undefined ||
      (event.data.type === "route" && event.data.data.keyIndex !== undefined);
    if (
      isRequested &&
      state.requestedKeyIndex === undefined &&
      state.keyIndex !== previous.keyIndex
    ) {
      const data = getNavigateData(state, state.keyIndex);
      if (data) vscode.postMessage({ type: "navigate-key", data });
    }
  });

  vscode.postMessage({ type: "ready" });
};
