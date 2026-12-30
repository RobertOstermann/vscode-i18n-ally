import { BaiduTranslate } from "@/translators/engines/baidu";
import type {
  TranslateEngine,
  TranslateOptions,
} from "@/translators/engines/base";
import { DeepL } from "@/translators/engines/deepl";
import { GoogleTranslate } from "@/translators/engines/google";
import { GoogleTranslateCN } from "@/translators/engines/googleCn";
import { LibreTranslate } from "@/translators/engines/libretranslate";
import { OpenAITranslate } from "@/translators/engines/openAi";

export class Translator {
  engines: Record<string, TranslateEngine> = {
    google: new GoogleTranslate(),
    "google-cn": new GoogleTranslateCN(),
    deepl: new DeepL(),
    libretranslate: new LibreTranslate(),
    baidu: new BaiduTranslate(),
    openai: new OpenAITranslate(),
  };

  async translate(options: TranslateOptions & { engine: string }) {
    const engine = this.engines[options.engine];
    if (!engine)
      throw new Error(`Unknown translation engine "${options.engine}"`);
    return await engine.translate(options);
  }
}
