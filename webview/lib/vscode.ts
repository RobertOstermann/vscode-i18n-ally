import type { WebviewMessage } from "@/protocol/messages";

type VsCodeApi = {
  postMessage: (message: WebviewMessage) => void;
  getState: () => unknown;
  setState: (state: unknown) => void;
};

declare function acquireVsCodeApi(): VsCodeApi;

/** VS Code only allows this call once. */
export const vscode = acquireVsCodeApi();
