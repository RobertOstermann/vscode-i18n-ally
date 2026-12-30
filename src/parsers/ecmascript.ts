import child_process from "child_process";
import path from "path";

import { Config } from "@/core/config";
import { Global } from "@/core/global";
import { i18n } from "@/i18n";
import { Log } from "@/utils/log";

import { Parser } from "./base";

const languageIds = {
  js: "javascript",
  ts: "typescript",
} as const;

const languageExts = {
  js: "m?js",
  ts: "ts",
} as const;

/**
 * What TypeScript 6 reports about compiler options that worked before: no
 * `rootDir`, and deprecated options or values. They do not matter here, and
 * would stop ts-node from loading the file. ts-node prefers the TypeScript
 * version of the project, older ones just do not have them.
 */
const IGNORED_DIAGNOSTICS = [5011, 5101, 5107];

export class EcmascriptParser extends Parser {
  readonly readonly = true;
  readonly spawnsProcess = true;

  constructor(public readonly id: "js" | "ts" = "js") {
    super([languageIds[id]], languageExts[id]);
  }

  async parse() {
    return {};
  }

  async dump() {
    return "";
  }

  async load(filepath: string) {
    const loader = path.resolve(Config.extensionPath, "assets/loader.cjs");
    const tsNode = Config.parsersTypescriptTsNodePath;
    const dir = Global.rootpath;
    const compilerOptions = {
      importHelpers: false,
      allowJs: true,
      module: "commonjs",
      ...Config.parsersTypescriptCompilerOption,
    };
    const options = JSON.stringify(compilerOptions).replace(/"/g, '\\"');

    const ignored = IGNORED_DIAGNOSTICS.map(
      (code) => `--ignore-diagnostics ${code}`,
    ).join(" ");

    return new Promise<any>((resolve, reject) => {
      const cmd = `${tsNode} --dir "${dir}" --transpile-only ${ignored} --compiler-options "${options}" "${loader}" "${filepath}"`;

      console.log(`[i18n-ally] spawn: ${cmd}`);
      child_process.exec(cmd, (err, stdout) => {
        if (err) return reject(err);
        try {
          resolve(JSON.parse(stdout.trim()));
        } catch (e) {
          reject(e);
        }
      });
    });
  }

  async save() {
    Log.error(i18n.t("prompt.writing_js"));
  }
}
