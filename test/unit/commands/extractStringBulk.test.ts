import { beforeEach, describe, expect, it, vi } from "vitest";
import { window } from "vscode";

import { batchHardStringExtraction } from "@/commands/extractStringBulk";
import { extractHardStrings } from "@/core/extract";
import { detectHardStrings } from "@/core/hardStrings";

const config = vi.hoisted(() => ({
  readonly: false,
  displayLanguage: "de",
  sourceLanguage: "en",
}));

vi.mock("@/core/config", () => ({ Config: config }));
vi.mock("@/core/global", () => ({
  Global: { interpretRefactorTemplates: (key: string) => [`t("${key}")`] },
}));
vi.mock("@/core/hardStrings", () => ({ detectHardStrings: vi.fn() }));
vi.mock("@/core/extract", () => ({
  extractHardStrings: vi.fn(),
  generateKeyFromText: (text: string) => text.toLowerCase(),
}));
vi.mock("@/editor/extract", () => ({
  detectionResultToExtraction: ({ text }: { text: string }) => ({
    rawText: text,
    range: "range",
  }),
}));
vi.mock("@/i18n", () => ({
  i18n: { t: (...args: unknown[]) => args.join(" ") },
}));
vi.mock("@/utils/glob", () => ({ gitignoredGlob: vi.fn() }));
vi.mock("@/utils/log", () => ({
  Log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe("Extract all hard-coded strings", () => {
  const document = { uri: { fsPath: "/a.jsx" }, languageId: "javascriptreact" };
  const confirm = vi.fn();
  const inform = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    config.readonly = false;
    Object.assign(window, {
      activeTextEditor: { document },
      showWarningMessage: confirm,
      showInformationMessage: inform,
    });
    vi.mocked(detectHardStrings).mockResolvedValue([
      { text: "Hello", start: 0, end: 5 },
      { text: "World", start: 6, end: 11 },
    ] as never);
  });

  it("changes nothing until the user confirms", async () => {
    confirm.mockResolvedValue(undefined);
    await batchHardStringExtraction();
    expect(confirm.mock.calls[0]?.[0]).toBe(
      "prompt.extract_hard_strings_confirm 2 1 en",
    );
    expect(extractHardStrings).not.toHaveBeenCalled();
  });

  it("adds the messages to the source language", async () => {
    confirm.mockResolvedValue("prompt.button_yes");
    await batchHardStringExtraction();
    const extract = { range: "range", locale: "en" };
    expect(extractHardStrings).toHaveBeenCalledExactlyOnceWith(
      document,
      [
        {
          ...extract,
          ...{ keypath: "hello", message: "Hello", replaceTo: 't("hello")' },
        },
        {
          ...extract,
          ...{ keypath: "world", message: "World", replaceTo: 't("world")' },
        },
      ],
      true,
    );
  });

  it("does not ask when there is nothing to do", async () => {
    vi.mocked(detectHardStrings).mockResolvedValue([]);
    await batchHardStringExtraction();
    expect(inform).toHaveBeenCalledWith("prompt.no_hard_strings");
    expect(confirm).not.toHaveBeenCalled();
  });

  it("changes nothing in readonly mode", async () => {
    config.readonly = true;
    await batchHardStringExtraction();
    expect(detectHardStrings).not.toHaveBeenCalled();
  });
});
