import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionContext, Location, TreeItem } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import type { DetectionResult, KeyUsage } from "@/core/types";
import { i18n } from "@/i18n";
import { CurrentFileExtractionItem } from "@/views/items/currentFileExtractionItem";
import { CurrentFileInUseItem } from "@/views/items/currentFileInUseItem";
import { CurrentFileNotFoundItem } from "@/views/items/currentFileNotFoundItem";
import { FeedbackItem } from "@/views/items/feedbackItem";
import { HardStringDetectResultItem } from "@/views/items/hardStringDetectResultItem";
import { LocaleTreeItem } from "@/views/items/localeTreeItem";
import { LocationTreeItem } from "@/views/items/locationTreeItem";
import { ProgressRootItem } from "@/views/items/progressRootItem";
import { UsageReportRootItem } from "@/views/items/usageReportRootItem";
import { UsageReportTreeItem } from "@/views/items/usageReportTreeItem";
import type { CurrentFileLocalesTreeProvider } from "@/views/providers/currentFileLocalesTreeProvider";
import { openProject } from "~/unit/project";

const ctx = {
  asAbsolutePath: (file: string) => file,
} as unknown as ExtensionContext;

const files = {
  "locales/en.json": { home: { title: "Home", text: "Hi" }, list: ["one"] },
  "locales/de.json": { home: { title: "Start", text: "" } },
  ".vscode/i18n-ally-reviews.yml": `
reviews:
  home.title:
    locales:
      de:
        translation_candidate: { source: Home, text: Zuhause, time: "" }
        comments:
          - id: "1"
            type: request_change
            comment: Please check
            suggestion: Beginn
            user: { name: Test, email: "" }
          - id: "2"
            type: request_change
`,
};

const icon = (path: unknown): unknown =>
  path && typeof path === "object" && "light" in path ? path.light : path;

/** What VS Code reads from an item. */
const show = (item: TreeItem) => {
  const { command, ...rest } = {
    label: item.label,
    description: item.description,
    state: item.collapsibleState,
    icon: icon(item.iconPath),
    context: item.contextValue,
    id: item.id,
    tooltip: item.tooltip,
    command: item.command,
  };
  const args = command?.arguments?.map((i: unknown) =>
    i === item ? "<item>" : i,
  );
  return { ...rest, command: command && [command.command, args] };
};

interface Parent extends TreeItem {
  getChildren: () => Promise<TreeItem[]>;
}

/** The item and everything below it. */
const showAll = async (item: TreeItem): Promise<unknown> => {
  if (!("getChildren" in item)) return show(item);
  const children = await (item as Parent).getChildren();
  return {
    ...show(item),
    children: await Promise.all(children.map(showAll)),
  };
};

const progress = (locale: string) =>
  new ProgressRootItem(ctx, CurrentFile.loader.getCoverage(locale));

const locales = () =>
  Object.values(CurrentFile.loader.root.children).map(
    (node) => new LocaleTreeItem(ctx, node),
  );

beforeEach(() => {
  vi.spyOn(i18n, "t").mockImplementation((...args) => args.join(" "));
  vi.spyOn(process, "platform", "get").mockReturnValue("darwin");
});

describe("Tree items", () => {
  it("shows the tree", async () => {
    await openProject(files);
    expect(await Promise.all(locales().map(showAll))).toMatchSnapshot();
  });

  it("shows the tree when keys open in the editor", async () => {
    await openProject(files, { "editor.preferEditor": true, showFlags: false });
    expect(await Promise.all(locales().map(showAll))).toMatchSnapshot();
  });

  it("shows the tree when it is readonly", async () => {
    await openProject(files, { readonly: true });
    expect(await Promise.all(locales().map(showAll))).toMatchSnapshot();
  });

  it("shows the progress, with the reviews", async () => {
    await openProject(files);
    expect(await showAll(progress("en"))).toMatchSnapshot();
    expect(await showAll(progress("de"))).toMatchSnapshot();
  });

  it("shows a language that is hidden or displayed", async () => {
    await openProject(files, { ignoredLocales: ["de"], displayLanguage: "de" });
    expect(show(progress("de"))).toMatchSnapshot();
    await openProject(files, { ignoredLocales: ["de"] });
    expect(show(progress("de"))).toMatchSnapshot();
  });

  it("shows the current file", async () => {
    await openProject(files);
    const provider = (inUse: string[], notFound: string[]) =>
      ({
        ctx,
        pathsInUse: inUse,
        pathsNotFound: notFound,
      }) as unknown as CurrentFileLocalesTreeProvider;
    for (const i of [provider(["home.title"], ["nothing"]), provider([], [])]) {
      expect(await showAll(new CurrentFileInUseItem(i))).toMatchSnapshot();
      expect(await showAll(new CurrentFileNotFoundItem(i))).toMatchSnapshot();
      expect(await showAll(new CurrentFileExtractionItem(i))).toMatchSnapshot();
    }
  });

  it("shows hard-coded strings", async () => {
    await openProject(files);
    const { window } = await import("vscode");
    Object.assign(window.activeTextEditor!.document, {
      languageId: "typescriptreact",
    });
    const provider = { ctx } as unknown as CurrentFileLocalesTreeProvider;
    CurrentFile.hardStrings = undefined;
    expect(show(new CurrentFileExtractionItem(provider))).toMatchSnapshot();
    CurrentFile.hardStrings = [];
    expect(show(new CurrentFileExtractionItem(provider))).toMatchSnapshot();

    const detection = {
      text: " Hello ",
      start: 1,
      end: 6,
      document: { positionAt: (offset: number) => offset },
    } as unknown as DetectionResult;
    const { command, ...item } = show(
      new HardStringDetectResultItem(ctx, detection),
    );
    expect(item).toMatchSnapshot();
    expect(command?.[0]).toBe("i18n-ally.go-to-range");
  });

  it("shows the usage report", async () => {
    await openProject(files);
    const usage = (keypath: string, count: number) =>
      ({ keypath, occurrences: Array(count).fill({}) }) as KeyUsage;
    const used = usage("home.title", 2);
    const unused = usage("home.text", 0);
    const missing = usage("nothing", 1);
    expect([
      show(new UsageReportRootItem(ctx, "active", [used])),
      show(new UsageReportRootItem(ctx, "idle", [unused])),
      show(new UsageReportRootItem(ctx, "missing", [missing])),
      show(new UsageReportTreeItem(ctx, used, "active")),
      show(new UsageReportTreeItem(ctx, unused, "idle")),
      show(new UsageReportTreeItem(ctx, missing, "missing")),
    ]).toMatchSnapshot();
  });

  it("shows places in the code, and links", () => {
    const position = { line: 4, character: 2 };
    const location = {
      uri: "file.ts",
      range: { start: position, end: position },
    } as unknown as Location;
    expect(show(new LocationTreeItem(ctx, location))).toMatchSnapshot();
    expect(
      show(
        new FeedbackItem(ctx, { text: "Docs", icon: "help", url: "https://x" }),
      ),
    ).toMatchSnapshot();
  });
});
