import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class PhpGettextFramework extends Framework {
  id = "php-gettext";
  display = "PHP Gettext";
  monopoly = true;

  detection = {};

  languageIds: LanguageId[] = ["php"];

  enabledParsers = ["po"];

  // for visualize the regex, you can use https://regexper.com/
  usageMatchRegex = ["[^\\w\\d](?:gettext)\\(['\"`]({key})['\"`]"];

  refactorTemplates(keypath: string) {
    return [`gettext('${keypath}')`, keypath];
  }

  enableFeatures = {
    namespace: true,
  };
}
