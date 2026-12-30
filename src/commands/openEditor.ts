import { isNil } from "lodash";
import type { TextDocument } from "vscode";
import { commands, ViewColumn, window, workspace } from "vscode";

import type { CommandOptions } from "@/commands/manipulations/common";
import { Global } from "@/core/global";
import { i18n } from "@/i18n";
import type { ExtensionModule } from "@/modules";
import { promptKeys } from "@/utils/prompts";
import { LocaleTreeItem } from "@/views/items/localeTreeItem";
import { EditorPanel } from "@/webview/panel";

import { Commands } from "./commands";

export const openEditorModule: ExtensionModule = (ctx) => {
  // if the editor is bind with current document

  const supportedFileOpen = () => {
    const doc = window.activeTextEditor?.document;

    if (!doc || !Global.isLanguageIdSupported(doc.languageId)) return false;

    return true;
  };

  const openEditor = async (
    item?: string | LocaleTreeItem | CommandOptions,
  ) => {
    let key: string | undefined;
    let locale: string | undefined;
    let mode: EditorPanel["mode"] = "standalone";
    let index: number | undefined;

    // from command palette
    if (!item) {
      if (supportedFileOpen()) mode = "currentFile";

      key = await promptKeys(i18n.t("prompt.choice_key_to_open"));
    }
    // from tree view
    else if (item instanceof LocaleTreeItem) {
      key = item.node.keypath;
      locale = item.node.type === "record" ? item.node.locale : undefined;
    }
    // from internal command call
    else if (typeof item === "string") {
      key = item;
    }
    // from hover
    else if (item.keypath) {
      key = item.keypath;
      locale = item.locale;
      if (!isNil(item.keyIndex)) {
        mode = "currentFile";
        index = item.keyIndex;
      }
    }

    if (!key) return;

    const panel = EditorPanel.createOrShow(
      ctx,
      mode === "currentFile" ? ViewColumn.Two : undefined,
    );
    panel.mode = mode;
    panel.openKey(key, locale, index);
  };

  function updateContext(doc?: TextDocument) {
    if (
      Global.enabled &&
      doc &&
      window.activeTextEditor?.document === doc &&
      EditorPanel.currentPanel?.visible &&
      supportedFileOpen()
    )
      EditorPanel.currentPanel.sendCurrentFileContext();
  }

  return [
    commands.registerCommand(Commands.open_in_editor, openEditor),
    commands.registerCommand(Commands.open_editor, openEditor),
    workspace.onDidSaveTextDocument(updateContext),
    window.onDidChangeActiveTextEditor((e) => updateContext(e?.document)),
  ];
};
