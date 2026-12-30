import assert from "assert";

import { describe, it } from "~/e2e/harness";
import { getExtension, getInternals, openFile, waitFor } from "~/e2e/shared";

// They are loaded by ts-node, in a process of its own
describe("Locale files in JS and TS", () => {
  it("loads the messages", async () => {
    await openFile("App.vue");
    await waitFor(() => getExtension().isActive, "the extension is active");

    const { CurrentFile, Global } = getInternals();
    await waitFor(
      () => Global.loader?.locales.length === 4,
      "the locales are loaded",
    );
    const { loader } = CurrentFile;
    assert.strictEqual(loader.getValueByKey("hello", "en"), "Hello");
    assert.strictEqual(loader.getValueByKey("hello", "fr"), "BONJOUR!");
    assert.strictEqual(loader.getValueByKey("hello", "ja"), "こんにちは");
  });
});

export { runTests as run } from "~/e2e/harness";
