import * as YAML from "js-yaml";
import { describe, expect, it } from "vitest";

import { Global } from "@/core/global";
import { openProject } from "~/unit/project";

const file = ".vscode/i18n-ally-reviews.yml";
const candidate = { source: "Home", text: "Start", time: "" };

const open = async (reviews?: object) => {
  const project = await openProject({
    "locales/en.json": { home: { title: "Home", text: "Welcome" } },
    "locales/de.json": {},
    ...(reviews && { [file]: YAML.dump({ reviews }) }),
  });
  return {
    ...project,
    readReviews: () => YAML.load(project.read(file)),
  };
};

const withCandidates = {
  "home.title": { locales: { de: { translation_candidate: candidate } } },
  "home.text": {
    locales: { de: { translation_candidate: { ...candidate, text: "Hallo" } } },
  },
};

describe("Suggested translations", () => {
  it("writes the suggestion, and removes it", async () => {
    const project = await open(withCandidates);
    await Global.reviews.applyTranslationCandidate("home.title", "de");
    expect(project.readJSON("locales/de.json")).toEqual({
      home: { title: "Start" },
    });
    expect(project.readReviews()).toEqual({
      reviews: { "home.text": withCandidates["home.text"] },
    });
  });

  it("writes the changed text", async () => {
    const project = await open(withCandidates);
    await Global.reviews.applyTranslationCandidate("home.title", "de", "Neu");
    expect(project.readJSON("locales/de.json")).toEqual({
      home: { title: "Neu" },
    });
  });

  it("applies several, and skips keys without one", async () => {
    const project = await open(withCandidates);
    await Global.reviews.applyTranslationCandidates([
      { keypath: "home.nothing", locale: "de" },
      { keypath: "home.title", locale: "de" },
      { keypath: "home.text", locale: "de" },
    ]);
    expect(project.readJSON("locales/de.json")).toEqual({
      home: { title: "Start", text: "Hallo" },
    });
    expect(Global.reviews.getTranslationCandidatesLocale("de")).toEqual([]);
  });

  it("discards one without changing the message", async () => {
    const project = await open(withCandidates);
    await Global.reviews.discardTranslationCandidate("home.title", "de");
    expect(project.readJSON("locales/de.json")).toEqual({});
    expect(Global.reviews.getTranslationCandidatesLocale("de")).toMatchObject([
      { keypath: "home.text", locale: "de" },
    ]);
  });
});

describe("Comments", () => {
  it("saves, changes and resolves a comment", async () => {
    const project = await open();
    const { reviews } = Global;
    await reviews.addComment("home.title", "de", {
      type: "request_change",
      suggestion: "Zuhause",
      user: { name: "Test", email: "" },
    });
    const [comment] = reviews.getComments("home.title", "de");
    const id = comment?.id ?? "";
    expect(project.read(file)).toContain("suggestion: Zuhause");

    await reviews.editComment("home.title", "de", { id, comment: "Please" });
    expect(reviews.getCommentById("home.title", "de", id)).toMatchObject({
      comment: "Please",
      suggestion: "Zuhause",
    });

    await reviews.applySuggestion("home.title", "de", id);
    expect(project.readJSON("locales/de.json")).toEqual({
      home: { title: "Zuhause" },
    });
    expect(reviews.getComments("home.title", "de")).toEqual([]);
  });

  it("keeps them when the key gets another name", async () => {
    const project = await open({
      home: { description: "The start page" },
      ...withCandidates,
    });
    await Global.reviews.renameKey("home.title", "start.title");
    expect(project.readReviews()).toMatchObject({
      reviews: { "start.title": withCandidates["home.title"] },
    });
    expect(Global.reviews.getReviews("home.title")).toEqual({});
  });
});

describe("The file", () => {
  it("keeps the reviews when it cannot be read", async () => {
    const project = await open(withCandidates);
    Object.assign((await import("vscode")).window, {
      showErrorMessage: () => undefined,
    });
    project.write(file, "<<<<<<< HEAD\n  a: [");
    await Global.reviews.init(project.root);
    expect(Global.reviews.getTranslationCandidatesLocale("de")).toHaveLength(2);
  });
});
