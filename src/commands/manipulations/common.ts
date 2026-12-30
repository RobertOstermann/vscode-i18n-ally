import { window } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import type { LocaleNode, LocaleRecord, Node } from "@/core/nodes";
import { i18n } from "@/i18n";
import type { EditTarget } from "@/protocol/messages";
import { LocaleTreeItem } from "@/views/items/localeTreeItem";
import { ProgressSubmenuItem } from "@/views/items/progressSubmenuItem";

export interface CommandOptions {
  keypath: string;
  locale?: string;
  from?: string;
  locales?: string[];
  keyIndex?: number;
  /** What gets the cursor when the editor opens */
  editing?: EditTarget;
}

export function getNodeOrRecord(
  item?: LocaleTreeItem | CommandOptions,
): LocaleNode | LocaleRecord | undefined {
  if (!item) return;

  if (item instanceof LocaleTreeItem) {
    return item.node.type !== "tree" ? item.node : undefined;
  }

  if (item.locale)
    return CurrentFile.loader.getRecordByKey(item.keypath, item.locale, true);
  else return CurrentFile.loader.getNodeByKey(item.keypath, true);
}

export function getNode(
  item?: LocaleTreeItem | CommandOptions | ProgressSubmenuItem,
) {
  if (!item) return;

  if (item instanceof ProgressSubmenuItem) return;

  if (item instanceof LocaleTreeItem) {
    if (item.node.type === "node") return item.node;
    return;
  }

  return CurrentFile.loader.getNodeByKey(item.keypath, true);
}

export async function getRecordFromNode(node: Node, defaultLocale?: string) {
  if (node.type === "tree") return;

  if (node.type === "record") return node;

  if (node.type === "node") {
    const locales = CurrentFile.loader.getShadowLocales(node);
    const locale =
      defaultLocale ||
      (await window.showQuickPick(Global.visibleLocales, {
        placeHolder: i18n.t("prompt.choice_locale"),
      }));
    if (!locale) return;
    return locales[locale];
  }
}
