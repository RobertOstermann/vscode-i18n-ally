import { beforeEach, describe, expect, it, vi } from "vitest";
import { window } from "vscode";

import { editKey } from "@/commands/manipulations/editKey";
import { newKey } from "@/commands/manipulations/newKey";

vi.mock("@/commands/manipulations/editKey", () => ({ editKey: vi.fn() }));
vi.mock("@/core/config", () => ({ Config: { sourceLanguage: "en" } }));
vi.mock("@/core/currentFile", () => ({
  CurrentFile: {
    loader: {
      rewriteKeys: (key: string) => key,
      getTreeNodeByKey: (key: string) => ["home", "home.title"].includes(key),
      getNodeByKey: (key: string) => key === "home.title",
    },
  },
}));
vi.mock("@/i18n", () => ({
  i18n: { t: (...args: unknown[]) => args.join(" ") },
}));
vi.mock("@/utils/log", () => ({ Log: { error: vi.fn() } }));

describe("Create a new key", () => {
  const ask = vi.fn();
  const warn = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    Object.assign(window, { showInputBox: ask, showWarningMessage: warn });
  });

  it.each(["home.new", "home.title"])(
    "opens the editor for %s",
    async (key) => {
      ask.mockResolvedValueOnce(key);
      await newKey();
      expect(editKey).toHaveBeenCalledExactlyOnceWith({
        keypath: key,
        locale: "en",
      });
    },
  );

  it("asks again when the key is a group", async () => {
    ask.mockResolvedValueOnce("home").mockResolvedValueOnce(undefined);
    await newKey();
    expect(warn).toHaveBeenCalledWith("prompt.key_is_group home");
    expect(ask.mock.lastCall?.[0]).toMatchObject({ value: "home" });
    expect(editKey).not.toHaveBeenCalled();
  });
});
