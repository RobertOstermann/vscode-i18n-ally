import { useSyncExternalStore } from "react";

import type { HostMessage } from "@/protocol/messages";

import type { EditorState } from "./editorState";
import { getNavigateData, initialState, reduceMessage } from "./editorState";
import { vscode } from "./vscode";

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
  vscode.setState(state);
  for (const listener of listeners) listener();
};

export const useEditorState = () =>
  useSyncExternalStore(subscribe, () => state);

export const setActiveLocale = (activeLocale: string) => {
  setState({ ...state, activeLocale });
};

/** Opens a key of the file next to the editor, and selects it in the file. */
export const goToKey = (index: number) => {
  const data = getNavigateData(state, index);
  if (!data || index === state.keyIndex) return;
  setState({ ...state, keyIndex: index });
  vscode.postMessage({ type: "navigate-key", data });
};

/** Starts to listen to the extension. */
export const connect = () => {
  window.addEventListener("message", (event: MessageEvent<HostMessage>) => {
    const previous = state;
    setState(reduceMessage(state, event.data));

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
