import assert from "assert";
import fs from "fs";
import { commands, languages, workspace } from "vscode";

import { describe, it } from "~/e2e/harness";
import {
  getInternals,
  getWorkspacePath,
  itEnablesFrameworks,
  itFindsKeys,
  itReportsCoverage,
  openFile,
  waitFor,
} from "~/e2e/shared";

describe("React with i18next", () => {
  itEnablesFrameworks("package.json", ["react-i18next"]);
  itReportsCoverage("en");
  itFindsKeys("src/App.jsx");

  it("finds the keys of a locale file with a namespace", async () => {
    const { KeyDetector } = getInternals();
    const document = await openFile("public/locales/de/pages/home.json");
    const usages = KeyDetector.getUsages(document);
    assert.strictEqual(usages?.type, "locale");
    assert.strictEqual(usages.namespace, "pages.home");
    assert.deepStrictEqual(
      usages.keys.map(({ key }) => key),
      ["title"],
    );
  });

  it("detects hard-coded strings", async () => {
    const { Commands, CurrentFile } = getInternals();
    const document = await openFile("src/App.jsx");
    await commands.executeCommand(Commands.detect_hard_strings);
    assert(CurrentFile.hardStrings?.some(({ text }) => text === "Plain Text"));

    const marked = await waitFor(
      () =>
        languages
          .getDiagnostics(document.uri)
          .find(({ code }) => code === "i18n-ally-hard-string"),
      "the strings are marked",
    );
    assert(marked);
  });

  it("extracts nothing without a locale file for the message", async () => {
    const { CurrentFile } = getInternals();
    const picked = new Map<string, string>();
    const pending = { keypath: "plain-text", locale: "en", value: "Text" };

    // there are two files, so it asks
    const question = CurrentFile.loader.prepareWrite(pending, picked);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await commands.executeCommand("workbench.action.closeQuickOpen");
    assert.strictEqual(await question, undefined);

    // and not again when it knows the file
    const file = getWorkspacePath("public/locales/en/translation.json");
    picked.set("en", file);
    const write = await CurrentFile.loader.prepareWrite(pending, picked);
    assert.strictEqual(write?.filepath, file);
  });

  it("renames a key with a namespace", async () => {
    const { Global } = getInternals();
    await Global.reviews.setDescription("pages.home.title", "The page title");
    await Global.reviews.addComment("pages.home.title", "de", {
      type: "comment",
      comment: "Is this right?",
    });

    const edit = await Global.loader?.renameKey(
      "pages.home.title",
      "pages.home.heading",
    );
    assert(edit);
    await workspace.applyEdit(edit);

    const document = await workspace.openTextDocument(
      getWorkspacePath("src/App.jsx"),
    );
    const text = document.getText();
    assert.match(text, /useTranslation\('pages\/home'\)\s+t\('heading'\)/);
    assert.match(text, /t\('pages\/home:heading'\)/);
    // the same name in another namespace
    assert.match(text, /t\('translation:title'\)/);

    for (const locale of ["en", "de"]) {
      const file = `public/locales/${locale}/pages/home.json`;
      const messages: unknown = JSON.parse(
        fs.readFileSync(getWorkspacePath(file), "utf-8"),
      );
      assert.deepStrictEqual(Object.keys(messages as object), ["heading"]);
    }

    const { description } = Global.reviews.getReviews("pages.home.heading");
    assert.strictEqual(description, "The page title");
    const [comment] = Global.reviews.getComments("pages.home.heading", "de");
    assert.strictEqual(comment?.comment, "Is this right?");
    const reviews = fs.readFileSync(
      getWorkspacePath(".vscode/i18n-ally-reviews.yml"),
      "utf-8",
    );
    assert.match(reviews, /pages\.home\.heading:/);
    assert.doesNotMatch(reviews, /pages\.home\.title:/);
  });
});

export { runTests as run } from "~/e2e/harness";
