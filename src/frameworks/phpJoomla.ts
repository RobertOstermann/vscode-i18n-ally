import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class PhpJoomlaFramework extends Framework {
  id = "php-joomla";
  display = "Joomla";

  detection = {
    composerJSON: ["joomla/application"],
  };

  languageIds: LanguageId[] = ["php"];

  enabledParsers = ["php"];

  // for visualize the regex, you can use https://regexper.com/
  usageMatchRegex = ["J?Text::(?:_|[\\w]+)\\(['\"]({key})['\"]"];

  refactorTemplates(keypath: string) {
    return [`JText::_('${keypath}')`, keypath];
  }
}
