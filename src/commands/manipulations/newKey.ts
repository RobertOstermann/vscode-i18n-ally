import { window } from "vscode";

import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { i18n } from "@/i18n";
import { keypathValidate } from "@/utils/keypathValidate";
import { Log } from "@/utils/log";

import { editKey } from "./editKey";

/**
 * Asks for a key, and opens the editor to write its message. The key is added
 * to the locale files with the first message. One that exists is not changed.
 */
export async function newKey(keypath?: string) {
  try {
    keypath = await window.showInputBox({
      value: typeof keypath === "string" ? keypath : "",
      prompt: i18n.t("prompt.new_key_path"),
      ignoreFocusOut: true,
    });

    if (!keypath) return;

    if (!keypathValidate(keypath)) {
      window.showWarningMessage(i18n.t("prompt.invalid_keypath"));
      await newKey(keypath);
      return;
    }

    const { loader } = CurrentFile;
    const locale = Config.sourceLanguage;
    const writeKeypath = loader.rewriteKeys(keypath, "write", { locale });

    // a message would replace all keys of the group
    if (
      loader.getTreeNodeByKey(writeKeypath) &&
      !loader.getNodeByKey(writeKeypath)
    ) {
      window.showWarningMessage(i18n.t("prompt.key_is_group", writeKeypath));
      await newKey(keypath);
      return;
    }

    await editKey({ keypath: writeKeypath, locale });
  } catch (err) {
    Log.error(String(err));
  }
}
