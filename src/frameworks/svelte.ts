import type { TextDocument } from "vscode";

import { detectTemplateHardStrings } from "@/extraction/detect";
import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class SvelteFramework extends Framework {
  id = "svelte";
  display = "Svelte";

  detection = {
    packageJSON: ["svelte-i18n", "sveltekit-i18n"],
  };

  languageIds: LanguageId[] = ["javascript", "typescript", "svelte"];

  // for visualize the regex, you can use https://regexper.com/
  usageMatchRegex = [
    "(?:\\$(?:_|t|format)|(?:get)\\(\\s*(?:_|t|format)\\s*\\))\\(\\s*['\"`]({key})['\"`]",
  ];

  refactorTemplates(keypath: string) {
    return [
      `$_('${keypath}')`,
      `$t('${keypath}')`,
      `{ $t('${keypath}') }`,
      keypath,
    ];
  }

  supportAutoExtraction = ["svelte"];

  detectHardStrings(doc: TextDocument) {
    return detectTemplateHardStrings(doc.getText());
  }
}
