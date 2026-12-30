import fg from "fast-glob";
import path from "path";
import { commands, window, workspace } from "vscode";

import { Config } from "@/core/config";
import { i18n } from "@/i18n";
import type { ExtensionModule } from "@/modules";
import { slash } from "@/utils/file";
import { Log } from "@/utils/log";

import { Commands } from "./commands";

export class ConfigLocalesGuide {
  static async prompt() {
    const okText = i18n.t("prompt.config_locales_button");
    const result = await window.showInformationMessage(
      i18n.t("prompt.config_locales_info"),
      okText,
    );

    if (result !== okText) return;

    await this.config();
  }

  static async config() {
    const dirs = await this.pickDir();
    if (!dirs.length) return;

    Config.updateLocalesPaths(dirs);
    await this.success();
  }

  static async pickDir(): Promise<string[]> {
    const root = workspace.workspaceFolders?.[0]?.uri;
    if (!root) return [];

    const dirs = await window.showOpenDialog({
      defaultUri: root,
      canSelectFolders: true,
      canSelectFiles: false,
      canSelectMany: true,
    });

    return (dirs ?? []).map(
      ({ fsPath }) => slash(path.relative(root.fsPath, fsPath)) || ".",
    );
  }

  static async success() {
    await window.showInformationMessage(
      i18n.t("prompt.config_locales_success"),
    );
  }

  static async autoSet() {
    const rootPath = workspace.rootPath;
    if (!rootPath) return;

    const pattern = [
      "**/**/(locales|locale|i18n|lang|langs|language|languages|messages)",
    ];
    const result: string[] = await fg(pattern, {
      cwd: rootPath,
      ignore: [
        "**/node_modules",
        "**/dist",
        "**/test",
        "**/tests",
        "**/tmp",
        "**/build",
        "**/.build",
        "**/logs",
        "**/vendor", // PHP
        "**/vendors", // PHP
        "**/target", // Rust
      ],
      onlyDirectories: true,
    });

    if (result.length) {
      Config.updateLocalesPaths(result);

      await window.showInformationMessage(
        i18n.t("prompt.config_locales_auto_success", result.join(";")),
      );
    } else {
      Log.warn(i18n.t("prompt.locales_dir_not_found"), false);
      await this.prompt();
    }
  }
}

export const configLocalePathsModule: ExtensionModule = () => {
  return [
    commands.registerCommand(Commands.config_locales_auto, () =>
      ConfigLocalesGuide.autoSet(),
    ),
    commands.registerCommand(Commands.config_locales, () =>
      ConfigLocalesGuide.config(),
    ),
  ];
};
