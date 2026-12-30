import { StatusBarAlignment, window } from "vscode";

import { Commands } from "@/commands/commands";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { i18n } from "@/i18n";
import type { ExtensionModule } from "@/modules";

export const statusBarModule: ExtensionModule = () => {
  const priority = -1000;
  const bar1 = window.createStatusBarItem(
    StatusBarAlignment.Right,
    priority + 1,
  );
  const bar2 = window.createStatusBarItem(StatusBarAlignment.Right, priority);
  function update() {
    if (!Global.enabled) {
      bar1.hide();
      bar2.hide();
      return;
    }
    try {
      bar1.text = `$(globe) ${Config.sourceLanguage.toUpperCase()}`;
      bar1.command = Commands.config_source_language;
      bar1.tooltip = i18n.t("command.config_source_language");
      bar1.show();
      bar2.text = `$(eye) ${Config.displayLanguage.toUpperCase()}`;
      bar2.command = Commands.config_display_language;
      bar2.tooltip = i18n.t("command.config_display_language");
      bar2.show();
    } catch {
      bar1.hide();
      bar2.hide();
    }
  }

  update();

  return [bar1, bar2, CurrentFile.loader.onDidChange(() => update())];
};
