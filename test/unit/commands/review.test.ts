import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionContext } from "vscode";
import { commands, window } from "vscode";

import { Commands } from "@/commands/commands";
import { reviewModule } from "@/commands/review";

const reviews = vi.hoisted(() => ({
  applyTranslationCandidate: vi.fn(),
  discardTranslationCandidate: vi.fn(),
}));

vi.mock("@/core/global", () => ({ Global: { reviews } }));
vi.mock("@/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("@/views/items/reviewTranslationCandidates", () => ({
  ReviewTranslationCandidates: class {},
}));

describe("Apply a suggested translation", () => {
  const answer = vi.fn();
  const executeCommand = vi.fn();
  const handlers = new Map<string, (item: unknown) => Promise<void>>();

  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(window, { showInformationMessage: answer });
    Object.assign(commands, {
      executeCommand,
      registerCommand: (id: string, run: (item: unknown) => Promise<void>) =>
        handlers.set(id, run),
    });
    void reviewModule({} as ExtensionContext);
  });

  const run = () =>
    handlers.get(Commands.review_apply_translation)?.({
      keypath: "home.title",
      locale: "de",
      text: "Start",
    });

  it("opens the editor to change it", async () => {
    answer.mockResolvedValueOnce("prompt.button_edit_end_apply");
    await run();
    expect(executeCommand).toHaveBeenCalledExactlyOnceWith(
      Commands.open_in_editor,
      { keypath: "home.title", locale: "de", editing: "candidate" },
    );
    expect(reviews.applyTranslationCandidate).not.toHaveBeenCalled();
  });

  it("applies it as it is", async () => {
    answer.mockResolvedValueOnce("prompt.button_apply");
    await run();
    expect(reviews.applyTranslationCandidate).toHaveBeenCalledWith(
      "home.title",
      "de",
    );
    expect(executeCommand).not.toHaveBeenCalled();
  });
});
