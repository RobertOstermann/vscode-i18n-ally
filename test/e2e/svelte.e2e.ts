import { describe } from "~/e2e/harness";
import { itEnablesFrameworks } from "~/e2e/shared";

describe("Svelte", () => {
  itEnablesFrameworks("package.json", ["svelte", "general"]);
});

export { runTests as run } from "~/e2e/harness";
