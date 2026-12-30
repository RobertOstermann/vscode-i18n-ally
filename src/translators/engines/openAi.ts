import axios from "axios";

import { Config } from "@/core/config";

import { AiEngine } from "./ai";

const API_ROOT = "https://api.openai.com";

/**
 * The address for chats. Other services have the version somewhere in their
 * root (`/v1`, `/v1beta/openai`), without one it is `/v1`.
 */
export function getChatUrl(apiRoot?: string | null) {
  const root = (apiRoot || API_ROOT).replace(/\/+$/, "");
  const hasVersion = /\/v\d\w*(?:\/|$)/.test(root);
  return `${root}${hasVersion ? "" : "/v1"}/chat/completions`;
}

/** Translates with OpenAI, or with a service that has the same API. */
export class OpenAITranslate extends AiEngine {
  protected async ask(system: string, prompt: string, signal?: AbortSignal) {
    const apiKey = Config.openaiApiKey;
    const url = getChatUrl(Config.openaiApiRoot);
    if (!apiKey && url.startsWith(API_ROOT))
      throw new Error("OpenAI needs i18n-ally.translate.openai.apiKey");

    const { data } = await axios.post(
      url,
      {
        // no other options, each model supports different ones
        model: Config.openaiApiModel,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      },
      {
        signal,
        // local services need no key
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      },
    );
    return String(data.choices?.[0]?.message?.content ?? "");
  }
}
