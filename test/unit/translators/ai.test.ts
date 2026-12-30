import { describe, expect, it, vi } from "vitest";
import { lm } from "vscode";

import { buildPrompt, parseAnswer } from "@/translators/engines/ai";
import { getChatUrl } from "@/translators/engines/openAi";
import { pickModel, VsCodeTranslate } from "@/translators/engines/vscode";

const parse = (text: string, translation: unknown) =>
  parseAnswer(JSON.stringify({ 1: translation }), [{ text }])[0];

describe("the prompt and answer of AI engines", () => {
  it("sends the messages with their keys", () => {
    const messages = [{ keypath: "menu.a", text: "Open" }, { text: "Close" }];
    const prompt = buildPrompt({ messages, from: "en", to: "de" });
    expect(prompt).toContain('from "en" to "de"');
    expect(prompt).toContain(
      '{"1":{"key":"menu.a","text":"Open"},"2":{"text":"Close"}}',
    );
  });

  it("reads an answer in a code block, and finds missing translations", () => {
    const messages = [{ text: "Open" }, { text: "Close" }, { text: "Save" }];
    const answer = '```json\n{"1": "Öffnen", "3": "Speichern"}\n```';
    expect(parseAnswer(answer, messages)).toEqual([
      "Öffnen",
      undefined,
      "Speichern",
    ]);
    expect(parseAnswer("Sorry, {no}", messages)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("refuses translations with other placeholders", () => {
    expect(parse("Hi {name}", "Hallo {name}")).toBe("Hallo {name}");
    expect(parse("Hi {name}", "Hallo {Name}")).toBeUndefined();
    expect(parse("Hi {{name}}", "Hallo {name}")).toBeUndefined();
    expect(parse("%d of %s", "%s: %d")).toBe("%s: %d");
    expect(parse("%d files", "Dateien")).toBeUndefined();
    // another number of plural forms
    expect(parse("{n} day | {n} days", "{n} den | {n} dny | {n} dní")).toBe(
      "{n} den | {n} dny | {n} dní",
    );
  });

  it("accepts translated texts in ICU syntax", () => {
    const text = "{count, plural, one {file} other {files}}";
    const translation = "{count, plural, one {Datei} other {Dateien}}";
    expect(parse(text, translation)).toBe(translation);
    expect(parse(text, "{anzahl, plural, other {Dateien}}")).toBeUndefined();
  });
});

describe("OpenAI", () => {
  it.each([
    [undefined, "https://api.openai.com/v1/chat/completions"],
    ["http://localhost:11434/", "http://localhost:11434/v1/chat/completions"],
    [
      "https://openrouter.ai/api/v1",
      "https://openrouter.ai/api/v1/chat/completions",
    ],
    [
      "https://example.com/v1beta/openai/",
      "https://example.com/v1beta/openai/chat/completions",
    ],
  ])("finds the address for %s", (root, url) => {
    expect(getChatUrl(root)).toBe(url);
  });
});

describe("VS Code", () => {
  const large = { id: "1", family: "gpt-6", name: "GPT-6" };
  const small = { id: "2", family: "gpt-6-mini", name: "GPT-6 mini" };

  it("picks a small model, or the one of the setting", () => {
    expect(pickModel([large, small], "")).toBe(small);
    expect(pickModel([large], "")).toBe(large);
    expect(pickModel([large, small], "gpt-6")).toBe(large);
    expect(pickModel([large, small], "other")).toBeUndefined();
  });

  it("translates with the model", async () => {
    const engine = new VsCodeTranslate();
    const options = { text: "Open", from: "en", to: "de" };
    await expect(engine.translate(options)).rejects.toThrow(
      "no language models",
    );

    async function* answer() {
      yield '{"1":';
      yield '"Öffnen"}';
    }
    const sendRequest = async () => ({ text: answer() });
    vi.spyOn(lm, "selectChatModels").mockResolvedValue([
      { ...small, sendRequest } as never,
    ]);
    expect((await engine.translate(options)).result).toEqual(["Öffnen"]);
  });
});
