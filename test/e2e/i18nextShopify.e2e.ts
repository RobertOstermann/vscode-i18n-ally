import { describe } from "~/e2e/harness";
import {
  itEnablesFrameworks,
  itFindsKeys,
  itReportsCoverage,
} from "~/e2e/shared";

describe("Shopify React i18next", () => {
  itEnablesFrameworks("package.json", ["i18next-shopify"]);
  itReportsCoverage("en");
  itFindsKeys("src/App.jsx");
});

export { runTests as run } from "~/e2e/harness";
