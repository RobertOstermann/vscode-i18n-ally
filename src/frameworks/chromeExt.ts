import type { RewriteKeySource } from "@/core/types";
import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class ChromeExtensionFramework extends Framework {
  id = "chrome-ext";
  display = "Chrome Extension";

  detection = {};

  languageIds: LanguageId[] = ["javascript", "typescript", "html"];

  usageMatchRegex = ["i18n\\.getMessage\\(\\s*['\"`]({key})['\"`]"];

  refactorTemplates(keypath: string) {
    return [
      `chrome.i18n.getMessage('${keypath}')`,
      `browser.i18n.getMessage('${keypath}')`,
      keypath,
    ];
  }

  rewriteKeys(key: string, source: RewriteKeySource) {
    const suffix = ".message";
    if (source === "source")
      return key.endsWith(suffix) ? key.slice(0, -suffix.length) : key;
    return key.endsWith(suffix) ? key : `${key}${suffix}`;
  }
}
