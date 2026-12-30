import { Parser } from "htmlparser2";
import type { TextDocument } from "vscode";

import type { LanguageId } from "@/utils/languageId";

import type { ScopeRange } from "./base";
import { Framework } from "./base";

export class TranslocoFramework extends Framework {
  id = "transloco";
  display = "Angular Transloco";

  detection = {
    packageJSON: ["@jsverse/transloco", "@ngneat/transloco"],
  };

  languageIds: LanguageId[] = ["javascript", "typescript", "html"];

  usageMatchRegex = [
    // https://ngneat.github.io/transloco/docs/translation-in-the-template#pipe
    "[`'\"]({key})[`'\"][\\s\\n]*\\|[\\s\\n]*transloco",
    // https://ngneat.github.io/transloco/docs/translation-in-the-template#structural-directive
    "[^\\w\\d](?:t)\\([\\s\\n]*['\"`]({key})['\"`]",
    // https://ngneat.github.io/transloco/docs/translation-api
    "[^\\w\\d](?:translate|selectTranslate|getTranslateObject|selectTranslateObject|getTranslation|setTranslationKey)\\([\\s\\n]*[\"'`](.*?)[\"'`][\\s\\n]*\\)",
    // https://ngneat.github.io/transloco/docs/translation-in-the-template#attribute-directive
    "[^*\\w\\d]transloco=['\"`]({key})['\"`]",
  ];

  refactorTemplates(keypath: string) {
    return [`{{ '${keypath}' | transloco }}`, `t('${keypath}')`, keypath];
  }

  rewriteKeys(key: string) {
    // find extra scope
    const [actualKey, scope] = Array.from(
      key.matchAll(/['"`]([\w.]+)['"`]/gm),
      (match) => match[1],
    );

    // return new key if the extra scope regex matched
    return actualKey && scope ? `${scope}.${actualKey}` : key;
  }

  // support for `read` syntax
  // https://ngneat.github.io/transloco/docs/translation-in-the-template#utilizing-the-read-input
  getScopeRange(document: TextDocument): ScopeRange[] | undefined {
    if (document.languageId !== "html") return;

    const ranges: ScopeRange[] = [];

    const regex = /^.*read:\s*['"](.+?)['"].*$/;
    const tagStack: string[] = [];
    let stackDepth = -1;
    let namespace = "";
    let start = 0;

    const parser = new Parser(
      {
        onopentag(name, attribs) {
          tagStack.push(name);
          const attr = attribs["*transloco"];
          if (attr) {
            if (!regex.test(attr)) return;
            namespace = attr.replace(regex, "$1");
            start = parser.startIndex;
            stackDepth = tagStack.length;
          }
        },
        onclosetag() {
          if (tagStack.length === stackDepth) {
            if (namespace) {
              ranges.push({
                namespace,
                start,
                end: parser.endIndex,
              });
            }
            stackDepth = -1;
            namespace = "";
            start = 0;
          }
          tagStack.pop();
        },
      },
      { decodeEntities: true },
    );
    parser.write(document.getText());
    parser.end();

    return ranges;
  }
}
