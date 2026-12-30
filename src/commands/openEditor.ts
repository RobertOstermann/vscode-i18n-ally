import { get, isNil } from "lodash";
import type { TextDocument } from "vscode";
import { commands, ViewColumn, window, workspace } from "vscode";

import type { CommandOptions } from "@/commands/manipulations/common";
import { Global } from "@/core/global";
import { EXT_EDITOR_ID } from "@/meta";
import type { ExtensionModule } from "@/modules";
import type { EditTarget } from "@/protocol/messages";
import { LocaleTreeItem } from "@/views/items/localeTreeItem";
import { EditorPanel } from "@/webview/panel";

import { Commands } from "./commands";

/** The key that a saved state of the page has open. */
const getOpenKey = (state: unknown) => {
  const keypath: unknown = get(state, "openKey.keypath");
  return typeof keypath === "string" ? keypath : undefined;
};

const isSupported = (document?: TextDocument) =>
  !!document && Global.isLanguageIdSupported(document.languageId);

export const openEditorModule: ExtensionModule = (ctx) => {
  const openEditor = (item?: string | LocaleTreeItem | CommandOptions) => {
    let key: string | undefined;
    let locale: string | undefined;
    let index: number | undefined;
    let isBeside = false;
    let editing: EditTarget | undefined;
    const isNextToCode =
      !EditorPanel.currentPanel &&
      isSupported(window.activeTextEditor?.document);

    // from the command palette or the title of a view: with the list of keys
    if (!item) {
      EditorPanel.createOrShow(
        ctx,
        isNextToCode ? ViewColumn.Two : undefined,
      ).sendCurrentFileContext();
      return;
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
    // from hover, or to edit a message
    else {
      key = item.keypath;
      locale = item.locale;
      index = item.keyIndex;
      editing = item.editing;
      isBeside = !isNil(index) || (!!editing && isNextToCode);
    }

    if (!key) return;

    const panel = EditorPanel.createOrShow(
      ctx,
      isBeside ? ViewColumn.Two : undefined,
    );
    panel.sendCurrentFileContext();
    panel.openKey(key, locale, index, editing);
  };

  const updateContext = (document?: TextDocument) => {
    if (
      Global.enabled &&
      document === window.activeTextEditor?.document &&
      EditorPanel.currentPanel?.visible &&
      isSupported(document)
    )
      EditorPanel.currentPanel.sendCurrentFileContext();
  };

  return [
    commands.registerCommand(Commands.open_in_editor, openEditor),
    // the button in the title of a view also gets the selected item, ignore it
    commands.registerCommand(Commands.open_editor, (key?: unknown) =>
      openEditor(typeof key === "string" ? key : undefined),
    ),
    workspace.onDidSaveTextDocument(updateContext),
    window.onDidChangeActiveTextEditor((e) => updateContext(e?.document)),
    window.registerWebviewPanelSerializer(EXT_EDITOR_ID, {
      // VS Code restores the editor after a restart
      deserializeWebviewPanel: async (panel, state: unknown) => {
        const key = getOpenKey(state);
        const editor = EditorPanel.revive(ctx, panel);
        if (key) editor.openKey(key);
      },
    }),
  ];
};
