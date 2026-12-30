import assert from "assert";
import fs from "fs";
import { commands, ConfigurationTarget, workspace } from "vscode";

import { describe, it } from "~/e2e/harness";
import {
  getExtension,
  getInternals,
  getWorkspacePath,
  openFile,
  waitFor,
} from "~/e2e/shared";

describe("Editor", () => {
  it("opens without a key", async () => {
    await openFile("App.vue");
    await waitFor(() => getExtension().isActive, "the extension is active");
    const { Commands, EditorPanel, Global } = getInternals();
    await waitFor(() => Global.loader?.locales.length, "locales are loaded");

    // VS Code sends the selected item of the view
    await commands.executeCommand(Commands.open_editor, { label: "selected" });
    await waitFor(
      () => EditorPanel.currentPanel?.isReady,
      "the page of the editor is ready",
    );
    EditorPanel.currentPanel?.dispose();
  });

  it("edits a key in the editor", async () => {
    const { Commands, CurrentFile, EditorPanel } = getInternals();
    const [keypath] = CurrentFile.loader.keys;
    // it waited for an input box before
    await commands.executeCommand(Commands.edit_key, { keypath, locale: "en" });
    assert(EditorPanel.currentPanel);
    EditorPanel.currentPanel.dispose();
  });

  it("opens a key", async () => {
    await openFile("App.vue");
    await waitFor(() => getExtension().isActive, "the extension is active");

    const { CurrentFile, EditorPanel, Global } = getInternals();
    await waitFor(() => Global.loader?.locales.length, "locales are loaded");
    const [key] = CurrentFile.loader.keys;
    assert(key);

    await commands.executeCommand("i18n-ally.open-in-editor", key);
    // the page only says so when its script runs
    await waitFor(
      () => EditorPanel.currentPanel?.isReady,
      "the page of the editor is ready",
    );
  });

  it("saves a message", async () => {
    const { CurrentFile, Global } = getInternals();
    const [keypath] = CurrentFile.loader.keys;
    const locale = Global.loader?.locales[0];
    assert(keypath && locale);

    // otherwise it asks the user for the key style
    await workspace
      .getConfiguration("i18n-ally")
      .update("keystyle", "nested", ConfigurationTarget.Workspace);
    await CurrentFile.loader.write({ keypath, locale, value: "changed: yes" });
    const filepath = CurrentFile.loader.getFilepathByKey(keypath, locale);
    assert(filepath);
    assert(filepath.startsWith(getWorkspacePath(".")));
    await waitFor(
      () => fs.readFileSync(filepath, "utf-8").includes("changed: yes"),
      "the message is in the file",
    );
    await waitFor(
      () =>
        CurrentFile.loader.getValueByKey(keypath, locale) === "changed: yes",
      "the message is loaded",
    );
  });
});

export { runTests as run } from "~/e2e/harness";
