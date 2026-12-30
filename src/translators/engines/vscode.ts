import type { LanguageModelChat } from "vscode";
import { CancellationTokenSource, LanguageModelChatMessage, lm } from "vscode";

import { Config } from "@/core/config";
import { Log } from "@/utils/log";

import { AiEngine } from "./ai";

/** Small models are fast, good enough, and use little of a plan. */
const SMALL_MODEL = /\b(?:mini|haiku|flash|luna|small|nano)\b/i;

type Model = Pick<LanguageModelChat, "family" | "id" | "name">;

/** The model of the setting, or else a small one. */
export function pickModel<T extends Model>(models: T[], name: string) {
  if (name)
    return models.find((model) =>
      [model.id, model.family, model.name].includes(name),
    );
  return models.find(({ family }) => SMALL_MODEL.test(family)) ?? models[0];
}

/** Translates with the language models in VS Code, for example of Copilot. */
export class VsCodeTranslate extends AiEngine {
  protected async ask(system: string, prompt: string, signal?: AbortSignal) {
    // editors that are made from VS Code may not have it
    const models = (await lm?.selectChatModels()) ?? [];
    if (!models.length) throw new Error("VS Code has no language models");

    const name = Config.vscodeModel;
    const model = pickModel(models, name);
    if (!model) {
      const families = models.map(({ family }) => family).join(", ");
      throw new Error(`Unknown model "${name}", there are: ${families}`);
    }
    Log.info(`🤖 ${model.name}`, 1);

    const source = new CancellationTokenSource();
    const cancel = () => source.cancel();
    signal?.addEventListener("abort", cancel);
    try {
      const response = await model.sendRequest(
        // there are no system messages in this API
        [LanguageModelChatMessage.User(`${system}\n\n${prompt}`)],
        {},
        source.token,
      );
      let answer = "";
      for await (const part of response.text) answer += part;
      return answer;
    } finally {
      signal?.removeEventListener("abort", cancel);
      source.dispose();
    }
  }
}
