import { describe } from "~/e2e/harness";
import { itEnablesFrameworks } from "~/e2e/shared";

describe("Laravel", () => {
  itEnablesFrameworks("composer.json", ["laravel"]);
});

export { runTests as run } from "~/e2e/harness";
