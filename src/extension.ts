import type { ExtensionContext } from "vscode";
import { commands, workspace } from "vscode";

import { commandsModule } from "@/commands";
import { Commands } from "@/commands/commands";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { KeyDetector } from "@/core/keyDetector";
import { editorModule } from "@/editor";
import { Log } from "@/utils/log";
import { viewsModule } from "@/views";
import { EditorPanel } from "@/webview/panel";

import { i18n } from "./i18n";

export async function activate(ctx: ExtensionContext) {
  Log.info(`🈶 Activated, v${ctx.extension.packageJSON.version}`);

  Config.ctx = ctx;

  i18n.init(ctx.extensionPath);
  KeyDetector.init(ctx);

  // activate the extension
  await Global.init(ctx);
  CurrentFile.watch(ctx);

  // sync initial context keys
  commands.executeCommand(
    "setContext",
    "i18n-ally.contextMenu.disabled",
    Config.contextMenuDisabled,
  );

  // watch for config changes
  ctx.subscriptions.push(
    workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("i18n-ally.contextMenu.disabled"))
        commands.executeCommand(
          "setContext",
          "i18n-ally.contextMenu.disabled",
          Config.contextMenuDisabled,
        );
    }),
  );

  const modules = [commandsModule, editorModule, viewsModule];

  ctx.subscriptions.push(...modules.flatMap((module) => module(ctx)));
}

export function deactivate() {
  Log.info("🈚 Deactivated");
}

// for the tests that run in VS Code
export { Commands, Config, CurrentFile, EditorPanel, Global, KeyDetector, Log };
