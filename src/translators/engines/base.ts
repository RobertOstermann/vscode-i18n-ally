export interface TranslateEngineConfig {
  timeout?: number;
  apiKey?: string;
}

export interface TranslateOptions {
  text: string;
  from?: string;
  to?: string;
  /** The key of the message */
  keypath?: string;
  /** Stops the request, after a timeout or when the user cancels */
  signal?: AbortSignal;
}

export interface TranslateResult {
  text: string;
  from: string;
  to: string;
  response: any;
  linkToResult: string;
  error?: Error;
  result?: string[];
  detailed?: string[];
}

export abstract class TranslateEngine {
  /** How long to wait for an answer, before the next engine gets a try */
  readonly timeout: number = 30_000;

  constructor(public config: TranslateEngineConfig = {}) {}

  resolve(lang: string) {
    return lang;
  }

  abstract translate(options: TranslateOptions): Promise<TranslateResult>;
}
