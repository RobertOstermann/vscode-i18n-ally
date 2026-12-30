import assert from "assert";
import fs from "fs";

import { describe, it } from "~/e2e/harness";
import {
  getInternals,
  getWorkspacePath,
  itEnablesFrameworks,
  openFile,
  waitFor,
} from "~/e2e/shared";

describe("Vue i18n SFC", () => {
  itEnablesFrameworks("package.json", ["vue", "general", "vue-sfc"]);

  it("saves a message of a component in the component", async () => {
    const { CurrentFile } = getInternals();
    await openFile("src/App.vue");
    await waitFor(
      () => CurrentFile.loader.getNodeByKey("hello"),
      "the messages of the component are loaded",
    );

    // like the editor does, which does not know about files
    await CurrentFile.loader.write({
      keypath: "hello",
      locale: "ja",
      value: "changed",
    });
    const content = fs.readFileSync(getWorkspacePath("src/App.vue"), "utf-8");
    assert.match(content, /"ja": \{\s+"hello": "changed"/);
    assert.match(content, /"hello": "hello world!"/);
  });
});

export { runTests as run } from "~/e2e/harness";
