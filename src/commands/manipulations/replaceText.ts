import { window } from "vscode";

export async function replaceText(refactorTemplate: string) {
  const editor = window.activeTextEditor;
  if (!editor) return;

  await editor.edit((editBuilder) => {
    editBuilder.replace(editor.selection, refactorTemplate);
  });
}
