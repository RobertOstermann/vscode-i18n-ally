import { env, window } from "vscode";

import { i18n } from "@/i18n";
import type { LocaleTreeItem } from "@/views/items/localeTreeItem";

export async function copyKey({ node }: LocaleTreeItem) {
  await env.clipboard.writeText(node.keypath);
  window.showInformationMessage(i18n.t("prompt.key_copied"));
}
