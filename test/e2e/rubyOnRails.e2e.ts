import { describe } from "~/e2e/harness";
import { itEnablesFrameworks, itFindsKeys } from "~/e2e/shared";

describe("Ruby on Rails", () => {
  itEnablesFrameworks("Gemfile", ["ruby-rails"]);
  itFindsKeys("app/views/pages/index.html.erb");
});

export { runTests as run } from "~/e2e/harness";
