import { Log } from "@/utils/log";

import type { TranslateMessage } from "./engines/ai";
import type { Translator } from "./index";
import { TimeoutError } from "./index";

const MAX_MESSAGES = 50;
const MAX_CHARACTERS = 8000;

/** Splits messages into parts that a language model can answer at once. */
export function splitMessages<T extends { text: string }>(messages: T[]) {
  const batches: T[][] = [];
  let characters = 0;
  for (const message of messages) {
    const batch = batches.at(-1);
    characters += message.text.length;
    if (batch && batch.length < MAX_MESSAGES && characters <= MAX_CHARACTERS) {
      batch.push(message);
    } else {
      batches.push([message]);
      characters = message.text.length;
    }
  }
  return batches;
}

/** Runs at most `limit` tasks at the same time. */
function createLimiter(limit: number) {
  let active = 0;
  const waiting: (() => void)[] = [];

  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (active >= limit)
      // the task that ends hands over its place
      await new Promise<void>((resolve) => waiting.push(resolve));
    else active += 1;
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active -= 1;
    }
  };
}

export type TranslationResult =
  { text: string } | { error: Error } | { isCancelled: true };

/** Translates messages with the first engine that works for them. */
export class TranslationQueue {
  private readonly limit: ReturnType<typeof createLimiter>;
  /** Engines that do not work now, the other messages skip them */
  private readonly failed = new Map<string, Error>();

  constructor(
    private readonly options: {
      translator: Translator;
      engines: string[];
      /** How many requests to make at the same time */
      parallels: number;
      signal?: AbortSignal;
    },
  ) {
    this.limit = createLimiter(Math.max(1, options.parallels));
  }

  /** Never rejects. The results are in the order of the messages. */
  async translate(
    messages: TranslateMessage[],
    from: string,
    to: string,
  ): Promise<TranslationResult[]> {
    const { engines, signal, translator } = this.options;
    const texts = new Map<TranslateMessage, string>();
    const errors = new Map<TranslateMessage, Error>();

    // there is nothing to translate in an empty message
    for (const message of messages) if (!message.text) texts.set(message, "");

    for (const engine of engines) {
      const open = messages.filter((message) => !texts.has(message));
      if (!open.length || signal?.aborted) break;

      const translate = translator.isBatchEngine(engine)
        ? this.translateBatch
        : this.translateEach;
      await translate(engine, open, from, to, (message, result) => {
        if (typeof result === "string") texts.set(message, result);
        // the first engine is the one the user wants to know about
        else if (!errors.has(message)) errors.set(message, result);
      });

      const count = open.filter((message) => texts.has(message)).length;
      if (count) Log.info(`🌍 Translated ${count} with ${engine}`, 1);
    }

    return messages.map((message) => {
      const text = texts.get(message);
      if (text !== undefined) return { text };
      if (signal?.aborted) return { isCancelled: true };
      return {
        error: errors.get(message) ?? new Error("No translation engine works"),
      };
    });
  }

  /** Runs a request, unless the user canceled or the engine does not work. */
  private request<T>(
    engine: string,
    task: () => Promise<T>,
    isFailure: (error: Error) => boolean,
  ): Promise<T> {
    return this.limit(async () => {
      this.options.signal?.throwIfAborted();
      const failure = this.failed.get(engine);
      if (failure) throw failure;
      try {
        return await task();
      } catch (e) {
        const error = e as Error;
        if (!this.options.signal?.aborted) {
          Log.info(`🌎⚠️ ${engine} failed: ${String(error)}`, 1);
          if (isFailure(error)) this.failed.set(engine, error);
        }
        throw error;
      }
    });
  }

  private translateBatch = async (
    engine: string,
    messages: TranslateMessage[],
    from: string,
    to: string,
    onResult: (message: TranslateMessage, result: string | Error) => void,
  ) => {
    const { signal, translator } = this.options;
    try {
      const batch = { messages, from, to, signal };
      const results = await this.request(
        engine,
        () => translator.translateBatch(engine, batch),
        // it is not about a single message
        () => true,
      );
      messages.forEach((message, index) =>
        onResult(
          message,
          results[index] ?? new Error(`${engine} has no valid translation`),
        ),
      );
    } catch (e) {
      messages.forEach((message) => onResult(message, e as Error));
    }
  };

  private translateEach = async (
    engine: string,
    messages: TranslateMessage[],
    from: string,
    to: string,
    onResult: (message: TranslateMessage, result: string | Error) => void,
  ) => {
    const { signal, translator } = this.options;
    await Promise.all(
      messages.map(async (message) => {
        try {
          const result = await this.request(
            engine,
            async () => {
              const translation = await translator.translate({
                ...message,
                engine,
                from,
                to,
                signal,
              });
              if (translation.error) throw translation.error;
              const text = translation.result?.join("\n");
              if (!text) throw new Error(`${engine} has no translation`);
              return text;
            },
            (error) => error instanceof TimeoutError,
          );
          onResult(message, result);
        } catch (e) {
          onResult(message, e as Error);
        }
      }),
    );
  };
}
