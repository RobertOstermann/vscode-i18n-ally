import axios from "axios";

import { Config } from "@/core/config";

import type { TranslateOptions, TranslateResult } from "./base";
import { TranslateEngine } from "./base";

export class LibreTranslate extends TranslateEngine {
  apiRoot = "http://localhost:5000";

  async translate(options: TranslateOptions) {
    const { from = "auto", to = "auto" } = options;

    let apiRoot = this.apiRoot;
    if (Config.libreTranslateApiRoot) apiRoot = Config.libreTranslateApiRoot;

    const response = await axios.post(
      `${apiRoot}/translate`,
      {
        q: options.text,
        source: from,
        target: to,
        format: "html",
      },
      {
        signal: options.signal,
        headers: {
          "Content-Type": "application/json",
        },
      },
    );

    return this.transform(response, options);
  }

  transform(response: any, options: TranslateOptions): TranslateResult {
    const { text, to = "auto" } = options;

    const r: TranslateResult = {
      text,
      to,
      from: response.src,
      response,
      result: [response.data.translatedText],
      linkToResult: "",
    };

    return r;
  }
}
