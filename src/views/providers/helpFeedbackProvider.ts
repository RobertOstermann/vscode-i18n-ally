import type {
  Command,
  ExtensionContext,
  TreeDataProvider,
  TreeItem,
} from "vscode";

import { Commands } from "@/commands/commands";
import { i18n } from "@/i18n";
import { links } from "@/links";
import { FeedbackItem } from "@/views/items/feedbackItem";

export interface FeedbackItemDefinition {
  text: string;
  desc?: string;
  icon: string;
  url?: string;
  command?: Command;
}

export class HelpFeedbackProvider implements TreeDataProvider<FeedbackItem> {
  constructor(private ctx: ExtensionContext) {}

  getTreeItem(element: FeedbackItem): TreeItem {
    return element;
  }

  async getChildren(element?: FeedbackItem) {
    if (element) return []; // no child

    return [
      {
        text: i18n.t("feedback.document"),
        icon: "help-documentation",
        url: links.document,
      },
      {
        text: i18n.t("feedback.github"),
        icon: "help-star",
        url: links.github,
      },
      {
        text: i18n.t("feedback.report_issues"),
        icon: "help-report-issue",
        url: links.issues,
      },
      {
        text: i18n.t("feedback.support"),
        icon: "help-heart",
        command: {
          title: i18n.t("feedback.support"),
          command: Commands.support,
        },
      },
    ].map((i) => new FeedbackItem(this.ctx, i));
  }
}
