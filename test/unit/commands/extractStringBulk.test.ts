import { beforeEach, describe, expect, it, vi } from "vitest";
import { window, workspace } from "vscode";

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
  const document = {
    uri: { fsPath: "/a.jsx" },
    languageId: "javascriptreact",
    positionAt: () => ({ line: 4 }),
  };
  const pick = vi.fn();
  const inform = vi.fn();
  const warn = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    config.readonly = false;
    Object.assign(window, {
      activeTextEditor: { document },
      showQuickPick: pick,
      showWarningMessage: warn,
      showInformationMessage: inform,
    });
    Object.assign(workspace, { asRelativePath: () => "a.jsx" });
    vi.mocked(extractHardStrings).mockResolvedValue(true);
    pick.mockImplementation(async (items: unknown[]) => items);
    vi.mocked(detectHardStrings).mockResolvedValue([
      { text: "Hello", start: 0, end: 5 },
      { text: "World", start: 6, end: 11 },
    ] as never);
  });

  it("changes nothing when the user cancels", async () => {
    pick.mockResolvedValue(undefined);
    await batchHardStringExtraction();
    expect(pick.mock.calls[0]![0]).toMatchObject([
      { label: "Hello", description: "a.jsx:5", picked: true },
      { label: "World", description: "a.jsx:5", picked: true },
    ]);
    expect(extractHardStrings).not.toHaveBeenCalled();
  });

  it("only extracts the selected strings", async () => {
    pick.mockImplementation(async (items: { label: string }[]) =>
      items.filter(({ label }) => label === "World"),
    );
    await batchHardStringExtraction();
    const [, extracts] = vi.mocked(extractHardStrings).mock.calls[0]!;
    expect(extracts.map(({ message }) => message)).toEqual(["World"]);
  });

  it("stops when the user cancels the question for the file", async () => {
    vi.mocked(extractHardStrings).mockResolvedValue(false);
    await batchHardStringExtraction();
    expect(warn).toHaveBeenCalledWith("prompt.extraction_canceled");
  });

  it("adds the messages to the source language", async () => {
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
      new Map(),
    );
  });

  it("does not ask when there is nothing to do", async () => {
    vi.mocked(detectHardStrings).mockResolvedValue([]);
    await batchHardStringExtraction();
    expect(inform).toHaveBeenCalledWith("prompt.no_hard_strings");
    expect(pick).not.toHaveBeenCalled();
  });

  it("changes nothing in readonly mode", async () => {
    config.readonly = true;
    await batchHardStringExtraction();
    expect(detectHardStrings).not.toHaveBeenCalled();
  });
});
