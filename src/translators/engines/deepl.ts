import axios from "axios";
import qs from "qs";

import { Config } from "@/core/config";
import { Log } from "@/utils/log";

import type { TranslateOptions, TranslateResult } from "./base";
import { TranslateEngine } from "./base";

interface DeepLUsage {
  character_count: number;
  character_limit: number;
}

interface DeepLTranslate {
  detected_source_language: string;
  text: string;
}

interface DeepLTranslateRes {
  translations: DeepLTranslate[];
}

const deepl = axios.create({});

deepl.interceptors.request.use((req) => {
  req.baseURL = Config.deeplUseFreeApiEntry
    ? "https://api-free.deepl.com/v2"
    : "https://api.deepl.com/v2";

  req.params = {
    auth_key: Config.deeplApiKey,
  };

  if (req.method === "POST" || req.method === "post") {
    req.headers["Content-Type"] = "application/x-www-form-urlencoded";
    req.data = qs.stringify(req.data);
  }

  log(true, req);

  return req;
});

deepl.interceptors.response.use((res) => {
  log(true, res);

  return res;
});

function log(inspector: boolean, ...args: any[]): void {
  if (!Config.deeplLog) return;
  if (inspector) console.log("[DeepL]\n", ...args);
  else Log.raw(...args);
}

export async function usage(): Promise<DeepLUsage> {
  try {
    return await deepl.get<DeepLUsage>("/usage").then(({ data }) => data);
  } catch (err) {
    log(false, err);

    throw err;
  }
}

/** `en-US` -> `en` */
function stripLocaleCode(locale?: string): string | undefined {
  return locale?.split("-")[0] || undefined;
}

export class DeepL extends TranslateEngine {
  async translate(options: TranslateOptions) {
    try {
      const res: DeepLTranslateRes = await deepl({
        signal: options.signal,
        method: "POST",
        url: "/translate",
        data: {
          text: options.text,
          source_lang: stripLocaleCode(options.from),
          target_lang: stripLocaleCode(options.to),
        },
      }).then(({ data }) => data);

      return this.transform(res.translations, options);
    } catch (err) {
      log(false, err);

      throw err;
    }
  }

  transform(res: DeepLTranslate[], options: TranslateOptions): TranslateResult {
    const r: TranslateResult = {
      text: options.text,
      to: options.to || "auto",
      from: options.from || "auto",
      response: res,
      linkToResult: "",
      result: res?.map((translation) => translation.text),
    };

    if (!r.result) r.error = new Error("No result");

    log(
      false,
      `DEEPL TRANSLATE!! ${JSON.stringify(r.result)}, from ${options.from} to ${options.to}`,
    );

    return r;
  }
}
