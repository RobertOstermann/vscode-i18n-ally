import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class JekyllFramework extends Framework {
  id = "jekyll";
  display = "Jekyll";

  detection = {
    gemfile: ["jekyll-multiple-languages-plugin"],
  };

  languageIds: LanguageId[] = ["html"];

  usageMatchRegex = ["\\{\\%\\s+t\\s+({key})\\s+\\%\\}"];

  preferredKeystyle = "nested" as const;

  refactorTemplates(keypath: string) {
    return [`{% t ${keypath} %}`, keypath];
  }
}
