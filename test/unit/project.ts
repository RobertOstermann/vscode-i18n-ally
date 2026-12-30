import fs from "fs";
import os from "os";
import path from "path";
import { onTestFinished } from "vitest";
import type { ConfigurationChangeEvent, ExtensionContext } from "vscode";
import { commands, EventEmitter, window, workspace } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";

type Listener = (uri: { fsPath: string }) => void;

/** Stands in for a file watcher of VS Code, the test says what changed. */
export class FakeWatcher {
  isDisposed = false;
  private readonly listeners: Record<string, Listener[]> = {};

  constructor(readonly pattern: unknown) {}

  private on(type: string) {
    return (listener: Listener) => {
      (this.listeners[type] ??= []).push(listener);
      return { dispose: () => undefined };
    };
  }

  readonly onDidChange = this.on("change");
  readonly onDidCreate = this.on("create");
  readonly onDidDelete = this.on("delete");

  fire(type: "change" | "create" | "delete", fsPath: string) {
    for (const listener of this.listeners[type] ?? []) listener({ fsPath });
  }

  dispose() {
    this.isDisposed = true;
  }
}

/**
 * Opens a project with these files in a temporary folder, with the real loader,
 * parsers and frameworks. It is closed after the test.
 */
export const openProject = async (
  files: Record<string, string | object>,
  settings: Record<string, unknown> = {},
) => {
  const root = fs.mkdtempSync(
    path.join(fs.realpathSync(os.tmpdir()), "i18n-ally-"),
  );
  const resolve = (file: string) => path.join(root, file);
  const write = (file: string, content: string | object) => {
    fs.mkdirSync(path.dirname(resolve(file)), { recursive: true });
    fs.writeFileSync(
      resolve(file),
      typeof content === "string" ? content : JSON.stringify(content, null, 2),
    );
  };
  for (const [file, content] of Object.entries(files)) write(file, content);

  const values: Record<string, unknown> = {
    enabledFrameworks: ["react-i18next"],
    keystyle: "nested",
    localesPaths: ["locales"],
    sourceLanguage: "en",
    displayLanguage: "en",
    ...settings,
  };
  const watchers: FakeWatcher[] = [];
  const onDidChangeConfiguration = new EventEmitter<ConfigurationChangeEvent>();
  const folder = { uri: { fsPath: root } };
  const none = () => ({ dispose: () => undefined });
  const context = { subscriptions: [] } as unknown as ExtensionContext;

  Object.assign(workspace, {
    rootPath: root,
    workspaceFolders: [folder],
    getWorkspaceFolder: () => folder,
    getConfiguration: () => ({ get: (key: string) => values[key] }),
    createFileSystemWatcher: (pattern: unknown) => {
      const watcher = new FakeWatcher(pattern);
      watchers.push(watcher);
      return watcher;
    },
    onDidChangeConfiguration: onDidChangeConfiguration.event,
    onDidChangeWorkspaceFolders: none,
    onDidChangeTextDocument: none,
    onDidOpenTextDocument: none,
    onDidCloseTextDocument: none,
    onDidSaveTextDocument: none,
  });
  // the open file says which project is used
  const uri = { scheme: "file", fsPath: resolve("notes.txt") };
  Object.assign(window, {
    activeTextEditor: { document: { uri, languageId: "plaintext" } },
    onDidChangeActiveTextEditor: none,
  });
  Object.assign(commands, { executeCommand: () => undefined });

  CurrentFile.watch(context);
  await Global.init(context);

  onTestFinished(() => {
    context.subscriptions.forEach((i) => void i.dispose());
    fs.rmSync(root, { recursive: true, force: true });
  });

  return {
    context,
    root,
    resolve,
    write,
    /** The watchers of the locale folders */
    localeWatchers: () => watchers.filter((i) => typeof i.pattern === "object"),
    read: (file: string) => fs.readFileSync(resolve(file), "utf-8"),
    readJSON: (file: string): unknown =>
      JSON.parse(fs.readFileSync(resolve(file), "utf-8")),
    /** Changes a setting, like a user does. */
    configure: async (key: string, value: unknown) => {
      values[key] = value;
      await Global.update({
        affectsConfiguration: (i) => i === `i18n-ally.${key}`,
      });
    },
  };
};
