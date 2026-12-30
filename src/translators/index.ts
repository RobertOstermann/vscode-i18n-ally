import { BaiduTranslate } from "@/translators/engines/baidu";
import type {
  TranslateEngine,
  TranslateOptions,
} from "@/translators/engines/base";
import { ClaudeTranslate } from "@/translators/engines/claude";
import { DeepL } from "@/translators/engines/deepl";
import { GoogleTranslate } from "@/translators/engines/google";
import { GoogleTranslateCN } from "@/translators/engines/googleCn";
import { LibreTranslate } from "@/translators/engines/libretranslate";
import { OpenAITranslate } from "@/translators/engines/openAi";
import { VsCodeTranslate } from "@/translators/engines/vscode";

import type { TranslateBatch } from "./engines/ai";
import { AiEngine } from "./engines/ai";

/** The engine did not answer in time. */
export class TimeoutError extends Error {}

export class Translator {
  engines: Record<string, TranslateEngine> = {
    claude: new ClaudeTranslate(),
    vscode: new VsCodeTranslate(),
    google: new GoogleTranslate(),
    "google-cn": new GoogleTranslateCN(),
    deepl: new DeepL(),
    libretranslate: new LibreTranslate(),
    baidu: new BaiduTranslate(),
    openai: new OpenAITranslate(),
  };

  private getEngine(name: string) {
    const engine = this.engines[name];
    if (!engine) throw new Error(`Unknown translation engine "${name}"`);
    return engine;
  }

  /** Whether an engine takes many messages at once. */
  isBatchEngine(name: string) {
    return this.engines[name] instanceof AiEngine;
  }

  async translate(options: TranslateOptions & { engine: string }) {
    const engine = this.getEngine(options.engine);
    return await this.run(options.engine, options.signal, (signal) =>
      engine.translate({ ...options, signal }),
    );
  }

  async translateBatch(name: string, batch: TranslateBatch) {
    const engine = this.getEngine(name);
    if (!(engine instanceof AiEngine))
      throw new Error(`"${name}" takes one message at a time`);
    return await this.run(name, batch.signal, (signal) =>
      engine.translateBatch({ ...batch, signal }),
    );
  }

  /** Stops when the user cancels, or when the engine takes too long. */
  private async run<T>(
    name: string,
    userSignal: AbortSignal | undefined,
    request: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const { timeout } = this.getEngine(name);
    const controller = new AbortController();
    const { signal } = controller;

    const stop = () => controller.abort(userSignal?.reason);
    userSignal?.addEventListener("abort", stop);
    if (userSignal?.aborted) stop();
    const timer = setTimeout(() => {
      const message = `"${name}" did not answer in ${timeout / 1000} seconds`;
      controller.abort(new TimeoutError(message));
    }, timeout);

    try {
      signal.throwIfAborted();
      // do not rely on the engine to stop
      const stopped = new Promise<never>((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason as Error));
      });
      return await Promise.race([stopped, request(signal)]);
    } finally {
      clearTimeout(timer);
      userSignal?.removeEventListener("abort", stop);
    }
  }
}
