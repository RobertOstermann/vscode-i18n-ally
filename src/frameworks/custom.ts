import fs from "fs";
import * as YAML from "js-yaml";
import { castArray } from "lodash";
import path from "path";
import type { FileSystemWatcher, TextDocument } from "vscode";
import { workspace } from "vscode";

import { Global } from "@/core/global";
import { File } from "@/utils/file";
import type { LanguageId } from "@/utils/languageId";
import { Log } from "@/utils/log";

import type { ScopeRange } from "./base";
import { Framework } from "./base";

const customFrameworkConfigFilename =
  "./.vscode/i18n-ally-custom-framework.yml";

interface CustomFrameworkConfig {
  languageIds?: LanguageId[] | LanguageId;
  usageMatchRegex?: string[] | string;
  scopeRangeRegex?: string;
  refactorTemplates?: string[];
  monopoly?: boolean;

  keyMatchReg?: string[] | string; // deprecated. use "usageMatchRegex" instead
}

export class CustomFramework extends Framework {
  id = "custom";
  display = "Custom";

  private watcher: FileSystemWatcher | undefined;
  private data: CustomFrameworkConfig | undefined;

  detection = {
    none: (_: string[], root: string) => {
      return this.load(root);
    },
  };

  load(root: string) {
    this.startWatch(root);
    const filename = path.resolve(root, customFrameworkConfigFilename);

    if (!fs.existsSync(filename)) {
      this.data = undefined;
      return false;
    }

    try {
      const raw = File.readSync(filename);
      this.data = YAML.load(raw) as any;
      Log.info(
        `🍱 Custom framework setting loaded. \n${JSON.stringify(this.data, null, 2)}\n`,
      );
      return true;
    } catch (e) {
      Log.error(e);
      this.data = undefined;
      return false;
    }
  }

  get languageIds(): LanguageId[] {
    return castArray(this.data?.languageIds || []);
  }

  get usageMatchRegex(): string[] {
    return castArray(
      this.data?.usageMatchRegex ?? this.data?.keyMatchReg ?? [],
    );
  }

  // @ts-expect-error
  get monopoly() {
    return this.data?.monopoly || false;
  }

  set monopoly(_) {}

  refactorTemplates(keypath: string) {
    return (this.data?.refactorTemplates || ["$1"]).map((i) =>
      i.replace(/\$1/g, keypath),
    );
  }

  getScopeRange(document: TextDocument): ScopeRange[] | undefined {
    if (!this.data?.scopeRangeRegex) return undefined;

    if (!this.languageIds.includes(document.languageId as any)) return;

    const ranges: ScopeRange[] = [];
    const text = document.getText();
    const reg = new RegExp(this.data.scopeRangeRegex, "g");

    for (const match of text.matchAll(reg)) {
      // end previous scope
      const previous = ranges.at(-1);
      if (previous) previous.end = match.index;

      // start new scope if namespace provides
      if (match[1]) {
        ranges.push({
          start: match.index,
          end: text.length,
          namespace: match[1],
        });
      }
    }

    return ranges;
  }

  private startWatch(root?: string) {
    this.watcher?.dispose();
    this.watcher = undefined;
    if (!root) return;

    const watcher = workspace.createFileSystemWatcher(
      path.resolve(root, customFrameworkConfigFilename),
    );
    this.watcher = watcher;

    const reload = () => {
      Log.info("\n🍱 Custom framework setting changed. Reloading...");
      watcher.dispose();
      // loading the framework again starts a new watcher
      Global.update();
    };

    watcher.onDidChange(reload);
    watcher.onDidCreate(reload);
    watcher.onDidDelete(reload);
  }
}
