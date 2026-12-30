import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class I18nextFramework extends Framework {
  id = "i18next";
  display = "i18next";
  namespaceDelimiter = ":";

  // both `/` and `:` should work as delimiter, #425
  namespaceDelimitersRegex = /[:/]/g;

  detection = {
    packageJSON: {
      any: ["i18next"],
      none: ["react-i18next"],
    },
  };

  languageIds: LanguageId[] = [
    "javascript",
    "typescript",
    "javascriptreact",
    "typescriptreact",
    "ejs",
  ];

  // for visualize the regex, you can use https://regexper.com/
  usageMatchRegex = ["(?:i18next|i18n|req)\\.t\\(\\s*['\"`]({key})['\"`]"];

  derivedKeyRules = [
    "{key}_plural",
    "{key}_0",
    "{key}_1",
    "{key}_2",
    "{key}_3",
    "{key}_4",
    "{key}_5",
    "{key}_6",
    "{key}_7",
    "{key}_8",
    "{key}_9",
    // support v4 format as well as v3
    "{key}_zero",
    "{key}_one",
    "{key}_two",
    "{key}_few",
    "{key}_many",
    "{key}_other",
  ];

  refactorTemplates(keypath: string) {
    return [keypath];
  }

  rewriteKeys(key: string) {
    return key.replace(this.namespaceDelimitersRegex, ".");
  }
}
