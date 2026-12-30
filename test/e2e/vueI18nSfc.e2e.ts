import { describe } from "~/e2e/harness";
import { itEnablesFrameworks } from "~/e2e/shared";

describe("Vue i18n SFC", () => {
  itEnablesFrameworks("package.json", ["vue", "general", "vue-sfc"]);
});

export { runTests as run } from "~/e2e/harness";
