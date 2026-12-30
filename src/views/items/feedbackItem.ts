import type { ExtensionContext } from "vscode";

import { Commands } from "@/commands/commands";
import type { FeedbackItemDefinition } from "@/views/providers/helpFeedbackProvider";

import { BaseTreeItem } from "./base";

export class FeedbackItem extends BaseTreeItem {
  constructor(ctx: ExtensionContext, define: FeedbackItemDefinition) {
    super(ctx);
    this.getLabel = () => define.text;
    this.iconPath = define.icon.startsWith("$")
      ? define.icon
      : this.getIcon(define.icon);

    if (define.desc) this.tooltip = define.desc;
    if (define.command) {
      this.command = define.command;
    } else if (define.url) {
      this.command = {
        title: define.text,
        command: Commands.open_url,
        arguments: [define.url],
      };
    }
  }
}
