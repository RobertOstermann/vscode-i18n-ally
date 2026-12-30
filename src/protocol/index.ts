import { commands } from "vscode";

import { copyKey } from "@/commands/manipulations/copyKey";
import { goToKey } from "@/commands/manipulations/gotoKey";
import { translateKeys } from "@/commands/manipulations/translateKey";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { isDev } from "@/env";
import { i18n } from "@/i18n";
import { EXT_ID } from "@/meta";
import { Log } from "@/utils/log";

import type { EditorConfig, HostMessage, WebviewMessage } from "./messages";

/** The messages between the extension and the page of the editor. */
export class Protocol {
  ready = false;
  pendingMessages: HostMessage[] = [];

  constructor(
    private readonly _postMessage: (message: HostMessage) => Promise<void>,
    public extendHandler?: (message: WebviewMessage) => Promise<void>,
    public options?: {
      extendConfig?: Partial<EditorConfig>;
    },
  ) {}

  get config(): EditorConfig {
    const { locales } = CurrentFile.loader;
    return {
      debug: isDev,
      review: Config.reviewEnabled,
      locales,
      flags: locales.map((i) => Config.tagSystem.getFlagName(i)),
      showFlags: Config.showFlags,
      sourceLanguage: Config.sourceLanguage,
      displayLanguage: Config.displayLanguage,
      enabledFrameworks: Config.enabledFrameworks,
      ignoredLocales: Config.ignoredLocales,
      translateOverrideExisting: Config.translateOverrideExisting,
      translateWithoutSource:
        Config.translateFallbackToKey || Config.translatePromptSource,
      user: Config.reviewUser,

      ...this.options?.extendConfig,
    };
  }

  async postMessage(message: HostMessage) {
    this.pendingMessages.push(message);
    if (this.ready) {
      const pendingMessages = this.pendingMessages;
      this.pendingMessages = [];
      for (const msg of pendingMessages) await this._postMessage(msg);
    }
  }

  updateConfig() {
    this.postMessage({
      type: "config",
      data: this.config,
    });
  }

  updateI18nMessages() {
    this.postMessage({
      type: "i18n",
      data: i18n.messages,
    });
  }

  async handleMessages(message: WebviewMessage) {
    try {
      await this.handleMessage(message);
    } catch (e) {
      Log.error(e);
    }
  }

  private async handleMessage(message: WebviewMessage) {
    await this.extendHandler?.(message);

    switch (message.type) {
      case "ready":
        this.ready = true;
        this.postMessage({ type: "ready" });
        this.updateConfig();
        break;

      case "edit":
        await CurrentFile.loader.write({
          keypath: message.data.keypath,
          locale: message.data.locale,
          value: message.data.value,
        });
        break;

      case "copy-key":
        await copyKey(message.keypath);
        break;

      case "open-file":
        await goToKey({ keypath: message.keypath, locale: message.locale });
        break;

      case "translate":
        await translateKeys({
          ...message.data,
        });
        break;

      case "review.description":
        await Global.reviews.setDescription(
          message.keypath,
          message.description || undefined,
        );
        break;

      case "review.comment":
        await Global.reviews.addComment(
          message.keypath,
          message.locale,
          message.data,
        );
        break;

      case "review.edit":
        await Global.reviews.editComment(
          message.keypath,
          message.locale,
          message.data,
        );
        break;

      case "review.resolve":
        await Global.reviews.resolveComment(
          message.keypath,
          message.locale,
          message.commentId,
        );
        break;

      case "review.apply-suggestion":
        await Global.reviews.applySuggestion(
          message.keypath,
          message.locale,
          message.commentId,
        );
        break;

      case "open-builtin-settings":
        commands.executeCommand(
          "workbench.extensions.action.configure",
          EXT_ID,
        );
        break;

      case "translation.apply":
        await Global.reviews.applyTranslationCandidate(
          message.keypath,
          message.locale,
        );
        break;

      case "translation.edit":
        await Global.reviews.promptEditTranslation(
          message.keypath,
          message.locale,
        );
        break;

      case "translation.discard":
        await Global.reviews.discardTranslationCandidate(
          message.keypath,
          message.locale,
        );
        break;
    }
  }
}
