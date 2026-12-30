import { window, workspace } from "vscode";

import { overrideConfirm } from "@/commands/overrideConfirm";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import type { Node } from "@/core/nodes";
import { i18n } from "@/i18n";
import { keypathValidate } from "@/utils/keypathValidate";
import { Log } from "@/utils/log";
import type { LocaleTreeItem } from "@/views/items/localeTreeItem";

export async function renameKey(item?: LocaleTreeItem | string) {
  if (!item) return;

  let node: Node | undefined;

  if (typeof item === "string")
    node = CurrentFile.loader.getTreeNodeByKey(item);
  else node = item.node;

  if (!node) return;

  try {
    const oldkeypath = node.keypath;
    const newkeypath = await window.showInputBox({
      value: oldkeypath,
      prompt: i18n.t("prompt.enter_new_keypath"),
      ignoreFocusOut: true,
    });

    if (!newkeypath) return;

    if (!keypathValidate(newkeypath)) {
      window.showWarningMessage(i18n.t("prompt.invalid_keypath"));
      await renameKey(item);
      return;
    }

    if ((await overrideConfirm(newkeypath)) !== "override") return;

    const edit = await Global.loader?.renameKey(oldkeypath, newkeypath); // TODO:sfc
    if (edit) await workspace.applyEdit(edit);

    return newkeypath;
  } catch (err) {
    Log.error(err);
  }
}
