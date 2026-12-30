import { commands } from "vscode";

import { Commands } from "@/commands/commands";
import { Config } from "@/core/config";
import { LocaleTreeItem } from "@/views/items/localeTreeItem";

import type { CommandOptions } from "./common";
import { getNodeOrRecord } from "./common";

/** Opens the editor with the cursor in the message. */
export async function editKey(item?: LocaleTreeItem | CommandOptions) {
  const node = getNodeOrRecord(item);
  if (!node) return;

  const displayLocale =
    item instanceof LocaleTreeItem ? item.displayLocale : undefined;
  const options: CommandOptions = {
    keypath: node.keypath,
    locale:
      node.type === "record"
        ? node.locale
        : displayLocale || Config.displayLanguage,
    editing: "message",
  };
  await commands.executeCommand(Commands.open_in_editor, options);
}
