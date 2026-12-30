import { window } from "vscode";

import type { ExtensionModule } from "@/modules";
import { CurrentFileLocalesTreeProvider } from "@/views/providers/currentFileLocalesTreeProvider";
import { HelpFeedbackProvider } from "@/views/providers/helpFeedbackProvider";
import { LocalesTreeProvider } from "@/views/providers/localesTreeProvider";
import { ProgressProvider } from "@/views/providers/progressProvider";
import { UsageReportProvider } from "@/views/providers/usageReportProvider";

import { ViewIds } from "./viewIds";

export const viewsModule: ExtensionModule = (ctx) => {
  const currentFileTreeProvider = new CurrentFileLocalesTreeProvider(ctx);

  const usageReportProvider = new UsageReportProvider(ctx);
  usageReportProvider.view = window.createTreeView(ViewIds.usage, {
    treeDataProvider: usageReportProvider,
    showCollapseAll: true,
  });

  return [
    // Explorer tab
    window.createTreeView(ViewIds.file_in_explorer, {
      treeDataProvider: currentFileTreeProvider,
      showCollapseAll: true,
    }),

    // Extension tab
    window.createTreeView(ViewIds.file, {
      treeDataProvider: currentFileTreeProvider,
      showCollapseAll: true,
    }),
    window.createTreeView(ViewIds.progress, {
      treeDataProvider: new ProgressProvider(ctx),
      showCollapseAll: true,
    }),
    window.createTreeView(ViewIds.tree, {
      treeDataProvider: new LocalesTreeProvider(ctx),
      showCollapseAll: true,
    }),
    usageReportProvider.view,
    window.createTreeView(ViewIds.feedback, {
      treeDataProvider: new HelpFeedbackProvider(ctx),
    }),
  ];
};
