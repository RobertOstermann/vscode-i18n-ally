import fs from "fs";
import { commands } from "vscode";

import {
  getExtension,
  getInternals,
  getWorkspacePath,
  openFile,
  waitFor,
} from "~/e2e/shared";

const TIMEOUT = 30_000;

/** Runs the command, and confirms the list of strings that it shows. */
const extract = async () => {
  let isDone = false;
  const command = Promise.resolve(
    commands.executeCommand("i18n-ally.extract-hard-strings-batch"),
  ).finally(() => (isDone = true));

  const end = Date.now() + TIMEOUT;
  while (!isDone) {
    if (Date.now() > end) throw new Error("The extraction does not finish");
    await new Promise((resolve) => setTimeout(resolve, 200));
    if (!isDone)
      await commands.executeCommand(
        "workbench.action.acceptSelectedQuickOpenItem",
      );
  }
  await command;
};

/** Extracts the strings of `source.*`. VS Code calls this, see `run.ts`. */
export const run = async () => {
  const source = fs
    .readdirSync(getWorkspacePath("."))
    .find((name) => name.startsWith("source."));
  if (!source) throw new Error("The fixture has no source file");

  const document = await openFile(source);
  await waitFor(() => getExtension().isActive, "the extension is active");
  const { Global } = getInternals();
  await waitFor(() => Global.loader?.locales.length, "locales are loaded");

  await extract();
  await document.save();
  // the locale files are written after the command is done
  await new Promise((resolve) => setTimeout(resolve, 500));
};
