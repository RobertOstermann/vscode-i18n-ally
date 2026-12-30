import type { ExtensionContext } from "vscode";

import { Config } from "@/core/config";
import { Global } from "@/core/global";
import type { Coverage } from "@/core/types";
import { unicodeDecorate } from "@/utils/unicodeDecorator";
import { unicodeProgressBar } from "@/utils/unicodeProgressBar";

import type { BaseTreeItem } from "./base";
import { ProgressBaseItem } from "./progressBaseItem";
import { ProgressEmptyListItem } from "./progressEmptyListItem";
import { ProgressMissingListItem } from "./progressMissingListItem";
import { ProgressTranslatedListItem } from "./progressTranslatedListItem";
import { ReviewRequestChangesRoot } from "./reviewRequestChanges";
import { ReviewSuggestions } from "./reviewSuggestions";
import { ReviewTranslationCandidates } from "./reviewTranslationCandidates";
import { Separator } from "./separator";

export class ProgressRootItem extends ProgressBaseItem {
  constructor(ctx: ExtensionContext, node: Coverage) {
    super(ctx, node);
    this.description = this.getDescription();
    this.iconPath = this.visible
      ? this.getFlagIcon(this.locale)
      : this.getIcon("hidden", false);
    this.contextValue = this.getContext();
  }

  private getDescription() {
    const { translated, total } = this.node;
    const rate = total ? translated / total : 0;
    const percent = +(rate * 100).toFixed(1);
    const progress = unicodeProgressBar(
      Math.round(percent),
      process.platform === "darwin" ? "⣀⣄⣆⣇⣧⣷⣿" : undefined,
    );
    let description = `${progress}  ${percent}%  (${translated}/${total})`;
    if (this.isSource)
      description += unicodeDecorate("  source", "regional_indicator");
    else if (this.isDisplay)
      description += unicodeDecorate("  display", "regional_indicator");
    return description;
  }

  get locale() {
    return this.node.locale;
  }

  get visible() {
    return !Config.ignoredLocales.includes(this.locale);
  }

  get isSource() {
    return this.locale === Config.sourceLanguage;
  }

  get isDisplay() {
    return this.locale === Config.displayLanguage;
  }

  private getContext() {
    const context = ["progress"];
    if (!this.isSource) context.push("notsource");
    if (!this.isDisplay) context.push("notdisply");
    if (!this.visible) context.push("show");
    else if (!this.isDisplay)
      // should not hide if it's displaying
      context.push("hide");
    context.push("openable");
    return context.join("-");
  }

  async getChildren() {
    const items: BaseTreeItem[] = [
      new ProgressTranslatedListItem(this),
      new ProgressEmptyListItem(this),
      new ProgressMissingListItem(this),
    ];
    const reviewItems: BaseTreeItem[] = [];

    if (Config.reviewEnabled) {
      const comments = Global.reviews.getCommentsByLocale(this.locale);
      const translations = Global.reviews.getTranslationCandidatesLocale(
        this.locale,
      );
      const changeRequests = comments.filter(
        (c) => c.type === "request_change",
      );
      const suggestions = comments.filter((c) => c.suggestion);
      if (changeRequests.length)
        reviewItems.push(
          new ReviewRequestChangesRoot(this.ctx, this.locale, changeRequests),
        );
      if (suggestions.length)
        reviewItems.push(
          new ReviewSuggestions(this.ctx, this.locale, suggestions),
        );
      if (translations.length)
        reviewItems.push(
          new ReviewTranslationCandidates(this.ctx, this.locale, translations),
        );

      if (reviewItems.length) reviewItems.unshift(new Separator(this.ctx));
    }

    return [...items, ...reviewItems];
  }
}
