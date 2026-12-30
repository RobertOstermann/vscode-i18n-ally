import fg from "fast-glob";
import { uniq } from "lodash";
import path from "path";

import { Config } from "@/core/config";
import { Global } from "@/core/global";
import type { DirStructure } from "@/core/types";
import { Log } from "@/utils/log";

/** The share of folders that must be named like a locale */
const POSITIVE_RATE = 0.6;

/** The folders with locale files, as absolute paths. */
export const findLocaleDirs = async (
  rootpath: string,
  localesPaths: string[] = [],
): Promise<string[]> => {
  if (!localesPaths.length) return [];

  try {
    const dirs = await fg(localesPaths, {
      cwd: rootpath,
      onlyDirectories: true,
    });
    if (localesPaths.includes(".")) dirs.push(".");

    return uniq(dirs.map((dir) => path.resolve(rootpath, dir)));
  } catch (e) {
    Log.error(e);
    return [];
  }
};

/** Whether each locale has a file or a folder, from the settings or a guess. */
export const guessDirStructure = async (
  localeDir?: string,
): Promise<DirStructure> => {
  const config = Global.dirStructure;
  if (config !== "auto") return config;

  const dirnames = await fg("*", {
    onlyDirectories: true,
    cwd: localeDir,
    deep: 1,
    ignore: Config.ignoreFiles,
  });
  if (!dirnames.length) return "file";

  const positive = dirnames.filter((d) => Config.tagSystem.lookup(d)).length;
  return positive / dirnames.length >= POSITIVE_RATE ? "dir" : "file";
};
