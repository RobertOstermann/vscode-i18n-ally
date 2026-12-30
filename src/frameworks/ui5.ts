import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class UI5Framework extends Framework {
  id = "ui5";
  display = "SAP UI5";

  detection = {
    packageJSON: ["@ui5/cli"],
  };

  languageIds: LanguageId[] = ["json", "xml", "javascript", "typescript"];

  // for visualize the regex, you can use https://regexper.com/
  usageMatchRegex = [
    "\\{(i18n>{key})\\}",
    "getResourceBundle\\(\\)\\.getText\\(['\"`]({key})['\"`]",
    "\\{\\{({key})\\}\\}",
  ];

  refactorTemplates(keypath: string) {
    return [
      `{i18n>${keypath}}`,
      `this.getResourceBundle().getText("${keypath}")`,
      `{{${keypath}}}`,
      keypath,
    ];
  }

  rewriteKeys(key: string) {
    return /i18n>([\w\-.]*)/.exec(key)?.[1] ?? key;
  }

  enabledParsers = ["properties"];

  pathMatcher(): string {
    return "i18n_{locale}.properties";
  }

  enableFeatures = {
    LinkedMessages: true,
  };

  preferredLocalePaths = ["webapp/i18n"];

  preferredKeystyle = "flat" as const;
}
