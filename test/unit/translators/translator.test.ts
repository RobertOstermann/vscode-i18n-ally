import { describe, expect, it } from "vitest";

import { Translator } from "@/translators";
import type { TranslateResult } from "@/translators/engines/base";
import { TranslateEngine } from "@/translators/engines/base";
import { parseOutput } from "@/translators/engines/claude";

/** A service that never answers. */
class HangingEngine extends TranslateEngine {
  readonly timeout = 20;
  signal: AbortSignal | undefined;

  translate({ signal }: { signal?: AbortSignal }) {
    this.signal = signal;
    return new Promise<TranslateResult>(() => undefined);
  }
}

describe("Translator", () => {
  const options = { engine: "hanging", text: "ok" };

  it("stops waiting for a service that does not answer", async () => {
    const translator = new Translator();
    const engine = new HangingEngine();
    translator.engines.hanging = engine;
    await expect(translator.translate(options)).rejects.toThrow(
      '"hanging" did not answer',
    );
    expect(engine.signal?.aborted).toBe(true);
  });

  it("stops when the user cancels", async () => {
    const translator = new Translator();
    translator.engines.hanging = new HangingEngine();
    const controller = new AbortController();
    const { signal } = controller;
    const result = translator.translate({ ...options, signal });
    controller.abort(new Error("canceled"));
    await expect(result).rejects.toThrow("canceled");
  });
});

describe("Claude", () => {
  it("reads the output", () => {
    expect(parseOutput('{"result":"Öffnen"}')).toBe("Öffnen");
    expect(() =>
      parseOutput('{"is_error":true,"result":"Not logged in"}'),
    ).toThrow("Not logged in");
  });
});
