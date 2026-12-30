import type { ExtensionContext, TextDocument } from "vscode";
import { Range } from "vscode";

import { Commands } from "@/commands/commands";
import type { ExtractTextOptions } from "@/commands/extractString";
import type { DetectionResult } from "@/core/types";
import { i18n } from "@/i18n";

import { BaseTreeItem } from "./base";

export class HardStringDetectResultItem
  extends BaseTreeItem
  implements ExtractTextOptions
{
  text = "";
  isDynamic?: boolean;
  range: Range;
  rawText?: string;
  args?: string[];
  document: TextDocument;
  isInsert?: boolean | undefined;

  constructor(
    readonly ctx: ExtensionContext,
    public readonly detection: DetectionResult,
  ) {
    super(ctx, detection.text.trim());

    const document = this.detection.document!;

    this.document = document;
    this.rawText = detection.text.trim();
    this.isInsert = false;
    this.isDynamic = detection.isDynamic;

    this.contextValue = "i18n-ally-hard-string-item";

    this.range = new Range(
      document.positionAt(this.detection.start),
      document.positionAt(this.detection.end),
    );

    this.command = {
      title: i18n.t("command.go_to_range"),
      command: Commands.go_to_range,
      arguments: [this.detection.document, this.range],
    };
  }
}
