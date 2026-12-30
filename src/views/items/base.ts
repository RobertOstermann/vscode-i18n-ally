import type { ExtensionContext } from "vscode";
import { TreeItem } from "vscode";

import { Config } from "@/core/config";

export abstract class BaseTreeItem extends TreeItem {
  constructor(
    public readonly ctx: ExtensionContext,
    label = "",
  ) {
    super(label);
  }

  async getChildren(): Promise<BaseTreeItem[]> {
    return [];
  }

  getIcon(name: string, themed = true) {
    if (themed) {
      return {
        light: this.ctx.asAbsolutePath(`res/light/${name}.svg`),
        dark: this.ctx.asAbsolutePath(`res/dark/${name}.svg`),
      };
    } else {
      return this.ctx.asAbsolutePath(`res/dark/${name}.svg`);
    }
  }

  getFlagIcon(locale: string) {
    if (!Config.showFlags) return undefined;

    const flag = Config.tagSystem.getFlagName(locale);
    if (flag) return this.ctx.asAbsolutePath(`res/flags/${flag}.svg`);
  }
}
