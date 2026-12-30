import { describe } from "~/e2e/harness";
import { itEnablesFrameworks, itFindsKeys } from "~/e2e/shared";

describe("Vue i18n", () => {
  itEnablesFrameworks("package.json", ["vue", "general"]);
  itFindsKeys("App.vue");
});

export { runTests as run } from "~/e2e/harness";
