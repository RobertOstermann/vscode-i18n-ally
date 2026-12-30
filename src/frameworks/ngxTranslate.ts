import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class NgxTranslateFramework extends Framework {
  id = "ngx-translate";
  display = "Angular ngx-translate";

  detection = {
    packageJSON: ["@ngx-translate/core"],
  };

  languageIds: LanguageId[] = [
    "javascript",
    "javascriptreact",
    "typescript",
    "typescriptreact",
    "html",
  ];

  // for visualize the regex, you can use https://regexper.com/
  usageMatchRegex = [
    "[`'\"]({key})[`'\"][\\s\\n]*\\|[\\s\\n]*translate",
    // the key can also be the first one of an array, e.g. `get(['key'])`
    "(?:translate|translateService)\\.(?:get|instant|stream)\\([\\s\\n]*[[\\s\\n]*['\"`]({key})['\"`]",
    "[\\s\\n]translate>[\\s\\n]*({key})[\\s\\n]*</",
  ];

  refactorTemplates(keypath: string) {
    return [`{{ '${keypath}' | translate }}`, keypath];
  }
}
