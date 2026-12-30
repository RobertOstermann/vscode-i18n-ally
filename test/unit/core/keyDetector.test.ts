import { describe, expect, it } from "vitest";
import type { TextDocument } from "vscode";

import { KeyDetector } from "@/core/keyDetector";
import { openProject } from "~/unit/project";

const files = {
  "locales/en.json": { home: { title: "Home", text: "Welcome" } },
};

let count = 0;

const createDocument = (text: string, languageId = "typescriptreact") =>
  ({
    getText: () => text,
    languageId,
    uri: { fsPath: `/src/file${count++}.tsx` },
  }) as unknown as TextDocument;

const getKeys = (text: string) =>
  KeyDetector.getKeys(createDocument(text)).map(({ key }) => key);

describe("KeyDetector", () => {
  it("finds the keys, with their position", async () => {
    await openProject(files);
    const text = `<p title={t("home.title")}>{t('home.text')}</p>`;
    const keys = KeyDetector.getKeys(createDocument(text));
    expect(keys.map(({ key }) => key)).toEqual(["home.title", "home.text"]);
    expect(keys.map((i) => text.slice(i.start, i.end))).toEqual([
      "home.title",
      "home.text",
    ]);
    expect(keys.every(({ quoted }) => quoted)).toBe(true);
  });

  it("does not take a part of another word as a call", async () => {
    await openProject(files, { "usage.detectKeyLiterals": false });
    expect(getKeys(`format("home.title")`)).toEqual([]);
  });

  it("adds the namespace of the scope", async () => {
    await openProject(files);
    expect(
      getKeys(`const { t } = useTranslation("shop"); t("cart"); t("a:b")`),
    ).toEqual(["shop.cart", "a.b"]);
  });

  it("adds the default namespace", async () => {
    await openProject(files, { defaultNamespace: "common" });
    expect(getKeys(`; t("title")`)).toEqual(["common.title"]);
  });

  it("puts the prefix before the key", async () => {
    await openProject(files);
    expect(
      getKeys(`const home = withPrefix("home");\nhome("title"); t("other")`),
    ).toEqual(["home.title", "other"]);
  });

  it("finds existing keys in other strings when that is on", async () => {
    const text = `const key = "home.title"; const file = "home.png";`;
    await openProject(files, { "usage.detectKeyLiterals": true });
    expect(getKeys(text)).toEqual(["home.title"]);
    await openProject(files, { "usage.detectKeyLiterals": false });
    expect(getKeys(text)).toEqual([]);
  });

  it("leaves out unknown keys when that is on", async () => {
    await openProject(files, { ignoreMissingKeys: true });
    expect(getKeys(`; t("home.title"); t("home.nothing")`)).toEqual([
      "home.title",
    ]);
  });

  it("uses the pattern from the settings", async () => {
    await openProject(files, {
      "regex.usageMatch": ["msg<({key})>"],
      "usage.detectKeyLiterals": false,
    });
    expect(getKeys(`msg<home.title> t("home.text")`)).toEqual(["home.title"]);
  });

  it("finds the messages of a locale file", async () => {
    const project = await openProject(files);
    const document = {
      ...createDocument(project.read("locales/en.json"), "json"),
      uri: { fsPath: project.resolve("locales/en.json") },
    } as unknown as TextDocument;
    const usages = KeyDetector.getUsages(document);
    expect(usages).toMatchObject({ type: "locale", locale: "en" });
    expect(usages?.keys.map(({ key }) => key)).toEqual([
      "home.title",
      "home.text",
    ]);
  });
});
