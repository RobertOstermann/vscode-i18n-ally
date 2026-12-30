import { window } from "vscode";

import { overrideConfirm } from "@/commands/overrideConfirm";
import { CurrentFile } from "@/core/currentFile";
import type { Node } from "@/core/nodes";
import type { PendingWrite } from "@/core/types";
import { i18n } from "@/i18n";
import { keypathValidate } from "@/utils/keypathValidate";
import { Log } from "@/utils/log";
import type { LocaleTreeItem } from "@/views/items/localeTreeItem";

export async function duplicateKey(item?: LocaleTreeItem | string) {
  if (!item) return;

  let node: Node | undefined;

  if (typeof item === "string")
    node = CurrentFile.loader.getTreeNodeByKey(item);
  else node = item.node;

  if (!node || node.type !== "node") return;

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
      await duplicateKey(item);
      return;
    }

    if ((await overrideConfirm(newkeypath)) !== "override") return;

    const writes: PendingWrite[] = Object.values(node.locales).map((v) => {
      return {
        value: v.value,
        keypath: newkeypath,
        filepath: v.filepath,
        locale: v.locale,
      };
    });

    await CurrentFile.loader.write(writes);
  } catch (err) {
    Log.error(err);
  }
}
