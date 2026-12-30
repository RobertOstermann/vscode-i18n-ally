import { afterEach, describe, expect, it, vi } from "vitest";
import { window } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { openProject } from "~/unit/project";

const files = {
  "locales/en.json": { home: { title: "Home", text: "Welcome" } },
  "locales/de.json": { home: { title: "Start" } },
};
const namespaces = {
  "locales/en/home.json": { title: "Home" },
  "locales/en/shop.json": { cart: "Cart" },
  "locales/de/home.json": { title: "Start" },
};
const withNamespaces = {
  namespace: true,
  pathMatcher: "{locale}/{namespaces}.{ext}",
  includeSubfolders: true,
};

const write = (locale: string, keypath: string, value?: string) =>
  CurrentFile.loader.write({ locale, keypath, value });

describe("Loading", () => {
  it("reads the messages of every language", async () => {
    await openProject(files);
    const { loader } = CurrentFile;
    expect(loader.locales).toEqual(["en", "de"]);
    expect(loader.getValueByKey("home.title", "de")).toBe("Start");
    expect(loader.getValueByKey("home.text", "de")).toBeUndefined();
    expect(loader.getCoverage("de")).toMatchObject({
      total: 2,
      translated: 1,
      missingKeys: ["home.text"],
    });
  });

  it("finds out that the folders are the languages", async () => {
    await openProject({
      "locales/en/app.json": { title: "Home" },
      "locales/de/app.json": { title: "Start" },
    });
    expect(CurrentFile.loader.getValueByKey("title", "de")).toBe("Start");
  });

  it("puts the namespace before the key", async () => {
    await openProject(namespaces, withNamespaces);
    expect(CurrentFile.loader.getValueByKey("shop.cart", "en")).toBe("Cart");
  });

  it("keeps the other files when one is broken", async () => {
    Object.assign(window, { showErrorMessage: vi.fn() });
    await openProject({ ...files, "locales/fr.json": "{ broken" });
    expect(CurrentFile.loader.locales).toEqual(["en", "de"]);
  });
});

describe("Writing", () => {
  it("changes a message and keeps the rest", async () => {
    const project = await openProject(files);
    await write("en", "home.title", "Hello");
    expect(project.readJSON("locales/en.json")).toEqual({
      home: { title: "Hello", text: "Welcome" },
    });
    expect(CurrentFile.loader.getValueByKey("home.title", "en")).toBe("Hello");
  });

  it("writes to several languages at once", async () => {
    const project = await openProject(files);
    await CurrentFile.loader.write([
      { locale: "en", keypath: "a.b", value: "x" },
      { locale: "de", keypath: "a.b", value: "y" },
      { locale: "de", keypath: "home.text", value: "Hallo" },
    ]);
    expect(project.readJSON("locales/en.json")).toMatchObject({
      a: { b: "x" },
    });
    expect(project.readJSON("locales/de.json")).toEqual({
      home: { title: "Start", text: "Hallo" },
      a: { b: "y" },
    });
  });

  it("removes a message without a value", async () => {
    const project = await openProject(files);
    await write("en", "home.text");
    expect(project.readJSON("locales/en.json")).toEqual({
      home: { title: "Home" },
    });
  });

  it("writes flat keys", async () => {
    const project = await openProject(
      { "locales/en.json": { "home.title": "Home" } },
      { keystyle: "flat" },
    );
    await write("en", "home.text", "Hi");
    expect(project.readJSON("locales/en.json")).toEqual({
      "home.title": "Home",
      "home.text": "Hi",
    });
  });

  it("sorts the keys when that is on", async () => {
    const project = await openProject(files, { sortKeys: true });
    await write("en", "about", "About");
    expect(project.read("locales/en.json")).toMatch(
      /about[^]*home[^]*text[^]*title/,
    );
  });

  it("changes nothing when it is readonly", async () => {
    const project = await openProject(files, { readonly: true });
    await expect(write("en", "home.title", "x")).rejects.toThrow();
    expect(project.readJSON("locales/en.json")).toEqual(
      files["locales/en.json"],
    );
  });

  it("writes to the file of the namespace", async () => {
    const project = await openProject(namespaces, withNamespaces);
    await write("en", "shop.cart", "Basket");
    expect(project.readJSON("locales/en/shop.json")).toEqual({
      cart: "Basket",
    });
    expect(project.readJSON("locales/en/home.json")).toEqual({
      title: "Home",
    });
  });

  it("creates the file of a namespace that a language does not have", async () => {
    const project = await openProject(namespaces, withNamespaces);
    await write("de", "shop.cart", "Korb");
    expect(project.readJSON("locales/de/shop.json")).toEqual({ cart: "Korb" });
  });
});

describe("Picking the file for a new message", () => {
  const several = {
    "locales/en/home.json": { title: "Home" },
    "locales/en/shop.json": { cart: "Cart" },
  };
  const dirs = { pathMatcher: "{locale}/*.json", includeSubfolders: true };
  const pending = { locale: "en", keypath: "shop.new", value: "x" };

  const answerPick = (file?: string) => {
    const pick = vi.fn(
      async (items: { path: string }[]) =>
        file && items.find((i) => i.path.endsWith(file)),
    );
    Object.assign(window, { showQuickPick: pick });
    return pick;
  };

  afterEach(() => {
    Object.assign(window, { showQuickPick: undefined });
  });

  it("does not ask when there is only one", async () => {
    const project = await openProject(files);
    const pick = answerPick();
    const write = await CurrentFile.loader.prepareWrite(pending, new Map());
    expect(write?.filepath).toBe(project.resolve("locales/en.json"));
    expect(pick).not.toHaveBeenCalled();
  });

  it("asks once for a language, and gives up when the user cancels", async () => {
    const project = await openProject(several, dirs);
    const cancel = answerPick();
    const { loader } = CurrentFile;
    expect(await loader.prepareWrite(pending, new Map())).toBeUndefined();
    expect(cancel).toHaveBeenCalledOnce();

    const pick = answerPick("shop.json");
    const picked = new Map<string, string>();
    for (const keypath of ["a", "b"]) {
      const write = await loader.prepareWrite({ ...pending, keypath }, picked);
      expect(write?.filepath).toBe(project.resolve("locales/en/shop.json"));
    }
    expect(pick).toHaveBeenCalledOnce();
  });

  it("asks for a path when the language has no file", async () => {
    await openProject(files);
    const input = vi.fn(async () => "/new/fr.json");
    Object.assign(window, { showInputBox: input });
    const write = await CurrentFile.loader.prepareWrite(
      { ...pending, locale: "fr" },
      new Map(),
    );
    expect(write?.filepath).toBe("/new/fr.json");
  });

  it.each([
    ["most-similar-by-key", undefined],
    ["most-similar", "src/shop.tsx"],
  ])("follows the strategy %s", async (strategy, source) => {
    const project = await openProject(several, {
      ...dirs,
      "extract.targetPickingStrategy": strategy,
    });
    const pick = answerPick();
    const write = await CurrentFile.loader.prepareWrite(
      { ...pending, textFromPath: source && project.resolve(source) },
      new Map(),
    );
    expect(write?.filepath).toBe(project.resolve("locales/en/shop.json"));
    expect(pick).not.toHaveBeenCalled();
  });

  it.each([
    ["file-previous", 2],
    ["global-previous", 1],
  ])("remembers the answer with %s", async (strategy, questions) => {
    const project = await openProject(several, {
      ...dirs,
      "extract.targetPickingStrategy": strategy,
    });
    const pick = answerPick("home.json");
    for (const source of ["a.tsx", "a.tsx", "b.tsx"])
      await CurrentFile.loader.prepareWrite(
        { ...pending, textFromPath: project.resolve(source) },
        new Map(),
      );
    expect(pick).toHaveBeenCalledTimes(questions);
  });

  it("refuses what it cannot write", async () => {
    await openProject(files);
    await expect(
      CurrentFile.loader.prepareWrite(
        { ...pending, filepath: "/en.unknown" },
        new Map(),
      ),
    ).rejects.toThrow();
  });
});

describe("Renaming in the locale files", () => {
  it("moves the message of every language", async () => {
    const project = await openProject(files);
    await Global.loader?.renameKeyInLocales("home.title", "start.name");
    expect(project.readJSON("locales/en.json")).toEqual({
      home: { text: "Welcome" },
      start: { name: "Home" },
    });
    expect(project.readJSON("locales/de.json")).toMatchObject({
      start: { name: "Start" },
    });
  });

  it("moves it to the file of another namespace", async () => {
    const project = await openProject(
      { ...namespaces, "locales/de/shop.json": {} },
      withNamespaces,
    );
    await Global.loader?.renameKeyInLocales("home.title", "shop.title");
    expect(project.readJSON("locales/en/shop.json")).toEqual({
      cart: "Cart",
      title: "Home",
    });
    expect(project.readJSON("locales/en/home.json")).toEqual({});
  });
});

describe("Watching", () => {
  it("loads files that are changed, created and deleted", async () => {
    const project = await openProject(files);
    const [watcher] = project.localeWatchers();
    const value = (locale: string) =>
      CurrentFile.loader.getValueByKey("home.title", locale);

    project.write("locales/fr.json", { home: { title: "Accueil" } });
    watcher?.fire("create", project.resolve("locales/fr.json"));
    await vi.waitFor(() => expect(value("fr")).toBe("Accueil"));

    project.write("locales/de.json", { home: { title: "Zuhause" } });
    watcher?.fire("change", project.resolve("locales/de.json"));
    await vi.waitFor(() => expect(value("de")).toBe("Zuhause"), 3000);
  });

  it("stops when a setting makes a new loader", async () => {
    const project = await openProject(files);
    const [old] = project.localeWatchers();
    const oldLoader = Global.loader;

    await project.configure("includeSubfolders", true);
    expect(Global.loader).not.toBe(oldLoader);
    expect(old?.isDisposed).toBe(true);
    expect(project.localeWatchers().filter((i) => !i.isDisposed)).toHaveLength(
      1,
    );
    expect(CurrentFile.loader.getValueByKey("home.title", "de")).toBe("Start");
  });

  it("ignores a change that was reported before the loader was replaced", async () => {
    const project = await openProject(files);
    const [old] = project.localeWatchers();
    const onChange = vi.fn();
    Global.loader?.onDidChange(onChange);

    old?.fire("change", project.resolve("locales/de.json"));
    await project.configure("includeSubfolders", true);
    onChange.mockClear();
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(onChange).not.toHaveBeenCalled();
  });
});
