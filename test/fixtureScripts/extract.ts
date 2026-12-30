import fs from "fs";
import { commands } from "vscode";

import {
  getExtension,
  getInternals,
  getWorkspacePath,
  openFile,
  waitFor,
} from "~/e2e/shared";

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

  await commands.executeCommand("i18n-ally.extract-hard-strings-batch");
  await document.save();
  // the locale files are written after the command is done
  await new Promise((resolve) => setTimeout(resolve, 500));
};
