import { window } from "vscode";

import { overrideConfirm } from "@/commands/overrideConfirm";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import type { PendingWrite } from "@/core/types";
import { i18n } from "@/i18n";
import { keypathValidate } from "@/utils/keypathValidate";
import { Log } from "@/utils/log";
import { promptEdit } from "@/utils/prompts";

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

    const writeKeypath = CurrentFile.loader.rewriteKeys(keypath, "write", {
      locale: Config.sourceLanguage,
    });

    const shouldOverride = await overrideConfirm(writeKeypath, false, true);

    if (shouldOverride === "retry") {
      await newKey(keypath);
      return;
    }

    if (shouldOverride !== "override") return;

    const sourceLocale = Config.sourceLanguage;
    const value = await promptEdit(writeKeypath, sourceLocale, "");

    if (value === undefined) return;

    if (Config.keepFulfilled) {
      await CurrentFile.loader.write(
        Global.allLocales.map((locale): PendingWrite => ({
          value: sourceLocale === locale ? value : "",
          keypath: writeKeypath,
          locale,
        })),
        false,
      );
    } else {
      await CurrentFile.loader.write({
        value,
        keypath: writeKeypath,
        locale: sourceLocale,
      });
    }
  } catch (err) {
    Log.error(String(err));
  }
}
