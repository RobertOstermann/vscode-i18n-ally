import { commands, window } from "vscode";

import { Config } from "@/core/config";
import { Global } from "@/core/global";
import { i18n } from "@/i18n";
import type { ExtensionModule } from "@/modules";
import type { ProgressBaseItem } from "@/views/items/progressBaseItem";

import { Commands } from "./commands";

type PickLocaleOptions = string | { node?: { locale?: string } };

async function pickLocale(
  locale: PickLocaleOptions | undefined,
  type: "displayLanguage" | "sourceLanguage",
) {
  // from context menu
  if (typeof locale === "string" && locale) return locale;
  if (typeof locale === "object" && locale.node?.locale)
    return locale.node.locale;

  const locales = Global.visibleLocales;
  const placeHolder =
    type === "displayLanguage"
      ? i18n.t("prompt.select_display_locale", Config.displayLanguage)
      : i18n.t("prompt.select_source_locale", Config.sourceLanguage);

  return await window.showQuickPick(locales, { placeHolder });
}

function handler(type: "displayLanguage" | "sourceLanguage") {
  return async (options?: PickLocaleOptions) => {
    const locale = await pickLocale(options, type);
    if (locale) Config[type] = locale;
  };
}

function visibilityHandler(value?: boolean) {
  return (item: ProgressBaseItem) => {
    Config.toggleLocaleVisibility(item.node.locale, value);
  };
}

export const configLanguagesModule: ExtensionModule = () => {
  return [
    commands.registerCommand(
      Commands.config_display_language,
      handler("displayLanguage"),
    ),
    commands.registerCommand(
      Commands.set_display_language,
      handler("displayLanguage"),
    ),
    commands.registerCommand(
      Commands.config_source_language,
      handler("sourceLanguage"),
    ),
    commands.registerCommand(
      Commands.set_source_language,
      handler("sourceLanguage"),
    ),
    commands.registerCommand(
      Commands.locale_visibility_toggle,
      visibilityHandler(),
    ),
    commands.registerCommand(
      Commands.locale_visibility_show,
      visibilityHandler(true),
    ),
    commands.registerCommand(
      Commands.locale_visibility_hide,
      visibilityHandler(false),
    ),
  ];
};
