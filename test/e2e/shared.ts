import assert from "assert";
import path from "path";
import { extensions, Uri, window, workspace } from "vscode";

import type * as Extension from "@/extension";
import { it, matchSnapshot } from "~/e2e/harness";

const EXTENSION_ID = "RobertOstermann.i18n-ally-ostermann";

export const getExtension = () => {
  const extension = extensions.getExtension(EXTENSION_ID);
  assert(extension, "The extension is not installed");
  return extension;
};

/** The classes of the running extension, not a second copy of them. */
export const getInternals = (): typeof Extension =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require(path.join(getExtension().extensionPath, "dist/extension.cjs"));

/** Waits until `check` returns something. */
export const waitFor = async <T>(
  check: () => T | undefined | false | null,
  message: string,
): Promise<T> => {
  const end = Date.now() + 15_000;
  while (Date.now() < end) {
    const result = check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out: ${message}`);
};

export const getWorkspacePath = (name: string) => {
  const [folder] = workspace.workspaceFolders ?? [];
  assert(folder, "No folder is open");
  return path.join(folder.uri.fsPath, name);
};

export const openFile = async (name: string) => {
  const document = await workspace.openTextDocument(
    Uri.file(getWorkspacePath(name)),
  );
  await window.showTextDocument(document);
  return document;
};

/** Opens the project, and checks that the extension starts. */
export const itEnablesFrameworks = (entry: string, frameworks: string[]) => {
  it("is active", async () => {
    await openFile(entry);
    await waitFor(() => getExtension().isActive, "the extension is active");
  });

  it("enables correct frameworks", async () => {
    const { Global } = getInternals();
    await waitFor(() => Global.enabled, "the extension is enabled");
    assert.deepStrictEqual(
      Global.enabledFrameworks.map(({ id }) => id),
      frameworks,
    );
  });
};

export const itReportsCoverage = (locale: string) => {
  it("get correct coverage report", async () => {
    const { Global } = getInternals();
    const loader = await waitFor(
      () => (Global.loader?.locales.length ? Global.loader : undefined),
      "the locales are loaded",
    );
    matchSnapshot("get correct coverage report", loader.getCoverage(locale));
  });
};

export const itFindsKeys = (file: string) => {
  it("get keys", async () => {
    const { KeyDetector } = getInternals();
    const document = await openFile(file);
    const keys = await waitFor(() => {
      const found = KeyDetector.getKeys(document);
      return found.length && found;
    }, "keys are found");
    matchSnapshot("get keys", keys);
  });
};
