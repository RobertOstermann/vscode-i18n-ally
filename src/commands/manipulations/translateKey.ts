import { window } from "vscode";

import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import type { LocaleNode } from "@/core/nodes";
import type { AcceptableTranslateItem } from "@/core/translator";
import { Translator } from "@/core/translator";
import { i18n } from "@/i18n";
import { notEmpty } from "@/utils/utils";
import { LocaleTreeItem } from "@/views/items/localeTreeItem";
import { ProgressSubmenuItem } from "@/views/items/progressSubmenuItem";

import type { CommandOptions } from "./common";
import { getNode, getNodeOrRecord } from "./common";

export async function promptForSourceLocale(
  defaultLocale: string,
  node?: LocaleNode,
) {
  const locales = Global.allLocales;
  const placeHolder = i18n.t(
    "prompt.select_source_language_for_translating",
    defaultLocale,
  );

  const result = await window.showQuickPick(
    locales.map((locale) => ({
      label: locale,
      description: node?.getValue(locale),
    })),
    {
      placeHolder,
    },
  );

  return result && (result.label || defaultLocale);
}

export async function translateKeys(
  item?: LocaleTreeItem | ProgressSubmenuItem | CommandOptions,
) {
  let source: string | undefined;

  if (
    item &&
    !(item instanceof LocaleTreeItem) &&
    !(item instanceof ProgressSubmenuItem) &&
    item.from
  ) {
    source = item.from;
  } else {
    const node = getNode(item);

    source = Config.sourceLanguage;
    if (Config.translatePromptSource)
      source = await promptForSourceLocale(source, node);

    if (source === undefined) return;
  }

  let nodes: AcceptableTranslateItem[] = [];
  let targetLocales: string[] | undefined;

  if (item instanceof ProgressSubmenuItem) {
    const to = item.node.locale;
    nodes = item
      .getKeys()
      .map((key) => CurrentFile.loader.getRecordByKey(key, to, true))
      .filter(notEmpty);
  } else {
    if (item instanceof LocaleTreeItem) targetLocales = item.listedLocales;
    else targetLocales = item?.locales;

    const node = getNodeOrRecord(item);
    if (node) nodes.push(node);
  }

  Translator.translateNodes(CurrentFile.loader, nodes, source, targetLocales);
}
