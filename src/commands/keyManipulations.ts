import { commands } from "vscode";

import { copyKey } from "@/commands/manipulations/copyKey";
import { deleteKey } from "@/commands/manipulations/deleteKey";
import { duplicateKey } from "@/commands/manipulations/duplicateKey";
import { editKey } from "@/commands/manipulations/editKey";
import { fulfillKeys } from "@/commands/manipulations/fulfillKeys";
import { goToKey } from "@/commands/manipulations/gotoKey";
import { insertKey } from "@/commands/manipulations/insertKey";
import { markKeyInUse } from "@/commands/manipulations/markKeyInUse";
import { newKey } from "@/commands/manipulations/newKey";
import { renameKey } from "@/commands/manipulations/renameKey";
import { replaceText } from "@/commands/manipulations/replaceText";
import { translateKeys } from "@/commands/manipulations/translateKey";
import type { ExtensionModule } from "@/modules";

import { Commands } from "./commands";

export const keyManipulationsModule: ExtensionModule = () => {
  return [
    commands.registerCommand(Commands.copy_key, copyKey),
    commands.registerCommand(Commands.translate_key, translateKeys),
    commands.registerCommand(Commands.open_key, goToKey),
    commands.registerCommand(Commands.rename_key, renameKey),
    commands.registerCommand(Commands.edit_key, editKey),
    commands.registerCommand(Commands.delete_key, deleteKey),
    commands.registerCommand(Commands.fulfill_keys, fulfillKeys),
    commands.registerCommand(Commands.new_key, newKey),
    commands.registerCommand(Commands.duplicate_key, duplicateKey),
    commands.registerCommand(Commands.mark_key_as_in_use, markKeyInUse),
    commands.registerCommand(Commands.insert_key, insertKey),
    commands.registerCommand(Commands.replace_with, replaceText),
  ];
};
