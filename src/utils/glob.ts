import fs from "fs";
// @ts-expect-error
import { glob } from "glob-gitignore";
import { join, resolve } from "path";

import { Config } from "@/core/config";
import { Global } from "@/core/global";

import { Log } from "./log";

/** The patterns of a `.gitignore` file, without comments and blank lines. */
function parseGitignore(content: string) {
  return content
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "" && !line.startsWith("#"));
}

export async function gitignoredGlob(globStr: string, dir: string) {
  const root = Global.rootpath;
  const gitignorePath = join(root, ".gitignore");
  let gitignore: string[] = [];
  try {
    if (fs.existsSync(gitignorePath))
      gitignore = parseGitignore(
        await fs.promises.readFile(gitignorePath, "utf-8"),
      );
  } catch (e) {
    Log.error(e);
  }

  const ignore = [
    "node_modules",
    "dist",
    ...gitignore,
    ...(Global.localesPaths || []),
    ...Config.usageScanningIgnore,
  ];

  const files = (await glob(globStr, {
    cwd: dir,
    ignore,
  })) as string[];

  return files.map((f) => resolve(dir, f));
}
