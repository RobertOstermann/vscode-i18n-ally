import { describe, expect, it } from "vitest";

import { Translator } from "@/translators";
import { AiEngine } from "@/translators/engines/ai";
import type {
  TranslateOptions,
  TranslateResult,
} from "@/translators/engines/base";
import { TranslateEngine } from "@/translators/engines/base";
import { splitMessages, TranslationQueue } from "@/translators/queue";

/** Translates a text to `ai:text`, except the ones with "skip". */
class FakeAi extends AiEngine {
  requests = 0;
  error: Error | undefined;

  protected async ask(_system: string, prompt: string) {
    this.requests += 1;
    if (this.error) throw this.error;
    const messages = JSON.parse(prompt.slice(prompt.indexOf("{"))) as Record<
      string,
      { text: string }
    >;
    return JSON.stringify(
      Object.fromEntries(
        Object.entries(messages)
          .filter(([, { text }]) => !text.includes("skip"))
          .map(([id, { text }]) => [id, `ai:${text}`]),
      ),
    );
  }
}

class FakeService extends TranslateEngine {
  texts: string[] = [];
  active = 0;
  maxActive = 0;

  async translate({ text }: TranslateOptions): Promise<TranslateResult> {
    this.texts.push(text);
    this.active += 1;
    this.maxActive = Math.max(this.maxActive, this.active);
    await new Promise((resolve) => setTimeout(resolve, 2));
    this.active -= 1;
    if (text.includes("fail")) throw new Error("service failed");
    return {
      ...{ text, from: "en", to: "de", response: undefined },
      ...{ linkToResult: "", result: [`service:${text}`] },
    };
  }
}

function setup(parallels = 5, signal?: AbortSignal) {
  const ai = new FakeAi();
  const service = new FakeService();
  const translator = new Translator();
  Object.assign(translator.engines, { ai, service });
  const engines = ["ai", "service"];
  const queue = new TranslationQueue({
    ...{ translator, engines, parallels, signal },
  });
  const translate = (...texts: string[]) =>
    queue.translate(
      texts.map((text) => ({ text })),
      "en",
      "de",
    );
  return { ai, service, translate };
}

describe("splitMessages", () => {
  it("limits the messages and characters of a batch", () => {
    const sizes = (texts: string[]) =>
      splitMessages(texts.map((text) => ({ text }))).map((i) => i.length);
    expect(sizes([])).toEqual([]);
    expect(sizes(Array.from({ length: 120 }, () => "a"))).toEqual([50, 50, 20]);
    const long = "a".repeat(5000);
    expect(sizes([long, long, "a", "a".repeat(20_000), "a"])).toEqual([
      1, 2, 1, 1,
    ]);
  });
});

describe("TranslationQueue", () => {
  it("translates many messages with one request", async () => {
    const { ai, service, translate } = setup();
    expect(await translate("a", "", "b")).toEqual([
      { text: "ai:a" },
      { text: "" },
      { text: "ai:b" },
    ]);
    expect(ai.requests).toBe(1);
    expect(service.texts).toEqual([]);
  });

  it("translates what is missing with the next engine", async () => {
    const { service, translate } = setup();
    expect(await translate("a", "skip", "b")).toEqual([
      { text: "ai:a" },
      { text: "service:skip" },
      { text: "ai:b" },
    ]);
    expect(service.texts).toEqual(["skip"]);
  });

  it("does not ask an AI again that does not work", async () => {
    const { ai, translate } = setup();
    ai.error = new Error("not logged in");
    expect(await translate("a")).toEqual([{ text: "service:a" }]);
    // the error of the first engine is reported
    expect(await translate("b", "fail")).toEqual([
      { text: "service:b" },
      { error: ai.error },
    ]);
    expect(ai.requests).toBe(1);
  });

  it("limits the requests at the same time, for all batches", async () => {
    const { ai, service, translate } = setup(2);
    ai.error = new Error("not logged in");
    await Promise.all([translate("a", "b", "c"), translate("d", "e")]);
    expect(service.texts).toHaveLength(5);
    expect(service.maxActive).toBe(2);
  });

  it("stops when the user cancels, and keeps what is done", async () => {
    const controller = new AbortController();
    const { translate } = setup(1, controller.signal);
    const result = translate("a", "skip");
    setTimeout(() => controller.abort(), 1);
    expect(await result).toEqual([{ text: "ai:a" }, { isCancelled: true }]);
    expect(await translate("b")).toEqual([{ isCancelled: true }]);
  });
});
