import { window } from "vscode";

import { i18n } from "@/i18n";
import { promptKeys, promptTemplates } from "@/utils/prompts";

export async function insertKey() {
  const editor = window.activeTextEditor;
  const document = editor?.document;

  if (!editor || !document) return;

  const keypath = await promptKeys(i18n.t("prompt.choice_key_to_insert"));

  if (!keypath) return;

  const replacer = await promptTemplates(keypath, [], document);

  if (!replacer) return;

  await editor.edit((editBuilder) => {
    editBuilder.replace(editor.selection, replacer);
  });
}
