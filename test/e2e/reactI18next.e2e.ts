import { describe } from "~/e2e/harness";
import {
  itEnablesFrameworks,
  itFindsKeys,
  itReportsCoverage,
} from "~/e2e/shared";

describe("React with i18next", () => {
  itEnablesFrameworks("package.json", ["react-i18next"]);
  itReportsCoverage("en");
  itFindsKeys("src/App.jsx");
});

export { runTests as run } from "~/e2e/harness";
