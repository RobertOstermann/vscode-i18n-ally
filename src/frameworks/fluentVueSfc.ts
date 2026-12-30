import { Framework } from "./base";

export class FluentVueSFCFramework extends Framework {
  id = "fluent-vue-sfc";
  display = "fluent-vue SFC";

  detection = {
    packageJSON: [
      "fluent-vue-loader",
      "rollup-plugin-fluent-vue",
      "unplugin-fluent-vue",
    ],
  };

  languageIds = [];

  usageMatchRegex = [];

  refactorTemplates() {
    return [];
  }

  enableFeatures = {
    FluentVueSfc: true,
  };
}
