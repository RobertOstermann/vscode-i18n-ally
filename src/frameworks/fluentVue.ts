import type { TextDocument } from "vscode";

import type { DetectionResult } from "@/core/types";
import { detectTemplateHardStrings } from "@/extraction/detect";
import { defaultExtractionRules } from "@/extraction/rules";
import { ExtractionRule, ExtractionScore } from "@/extraction/rules/base";
import type { LanguageId } from "@/utils/languageId";

import { Framework } from "./base";

export class FluentVueFramework extends Framework {
  id = "fluent-vue";
  display = "fluent-vue";

  detection = {
    packageJSON: ["fluent-vue"],
  };

  languageIds: LanguageId[] = [
    "vue",
    "vue-html",
    "javascript",
    "typescript",
    "ejs",
  ];

  enabledParsers = ["ftl"];

  // for visualize the regex, you can use https://regexper.com/
  usageMatchRegex = [
    // Directive
    "v-t:({key})[\\s\\n=]",
    // Component
    "i18n[ (\\n]\\s*path=['\"`]({key})['\"`]",
    // Instance methods
    "(?:(?:this\\.|[^\\w\\d])(?:\\$t|\\$ta)\\()\\s*['\"`]({key})['\"`]",
    // fluent methods
    "(?:fluent\\.(?:format|formatAttrs)\\()\\s*['\"`]({key})['\"`]",
  ];

  refactorTemplates(
    keypath: string,
    args?: string[],
    document?: TextDocument,
    detection?: DetectionResult,
  ): string[] {
    let params = `'${keypath}'`;
    if (args?.length) params += `, [${args.join(", ")}]`;

    switch (detection?.source) {
      case "html-inline":
        return [`{{ $t(${params}) }}`];
      case "html-attribute":
        return [`$t(${params})`];
      case "js-string":
        return [`$t(${params})`, `this.$t(${params})`];
    }

    return [
      `{{ $t(${params}) }}`,
      `this.$t(${params})`,
      `$t(${params})`,
      keypath,
    ];
  }

  supportAutoExtraction = ["vue"];

  detectHardStrings(doc: TextDocument) {
    return detectTemplateHardStrings(doc.getText(), [
      new FluentVueExtractionRule(),
      ...defaultExtractionRules,
    ]);
  }
}

export class FluentVueExtractionRule extends ExtractionRule {
  name = "fluent-vue";

  shouldExtract(str: string) {
    // Looks like ftl format: "key = value"
    if (str.match(/[\w-]+\s?=.+/gm)) return ExtractionScore.MustExclude;
    return ExtractionScore.ShouldInclude;
  }
}
