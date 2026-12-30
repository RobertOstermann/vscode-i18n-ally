import { window } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { getFulfillAllWrites, getFulfillWrites } from "@/core/fulfill";
import { i18n } from "@/i18n";
import type { LocaleTreeItem } from "@/views/items/localeTreeItem";
import { ProgressSubmenuItem } from "@/views/items/progressSubmenuItem";

import type { CommandOptions } from "./common";

async function confirm(message: string) {
  const Yes = i18n.t("prompt.button_yes");
  const result = await window.showWarningMessage(message, { modal: true }, Yes);
  return result === Yes;
}

async function fulfillMissingKeysForProgress(item: ProgressSubmenuItem) {
  const locale = item.node.locale;
  const keys = item.getKeys();

  const confirmed = await confirm(
    i18n.t("prompt.fullfill_missing_confirm", keys.length, locale),
  );
  return confirmed ? getFulfillWrites(locale, keys) : [];
}

async function fulfillAllMissingKeys() {
  const confirmed = await confirm(
    i18n.t("prompt.fullfill_missing_all_confirm"),
  );
  return confirmed ? getFulfillAllWrites() : [];
}

export async function fulfillKeys(
  item?: LocaleTreeItem | ProgressSubmenuItem | CommandOptions,
) {
  if (item && !(item instanceof ProgressSubmenuItem)) return;

  const pendings = item
    ? await fulfillMissingKeysForProgress(item)
    : await fulfillAllMissingKeys();

  if (pendings.length) await CurrentFile.loader.write(pendings, false);
}
