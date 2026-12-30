import path from "path";
import { findBestMatch } from "string-similarity";
import { window } from "vscode";

import { Config } from "@/core/config";
import { Global } from "@/core/global";
import type { ParsedFile, PendingWrite } from "@/core/types";
import { TargetPickingStrategy } from "@/core/types";
import { i18n } from "@/i18n";
import { getCache, setCache } from "@/utils/cache";
import { replaceLocale } from "@/utils/pathMatcher";

export interface LocaleFiles {
  files: ParsedFile[];
  localeDirs: string[];
  rootpath: string;
  /** The namespace of a key that exists */
  getNamespace: (keypath: string) => string | undefined;
}

/** The file of the namespace, or where it belongs when the locale has none. */
const findNamespaceFile = (
  { files, getNamespace }: LocaleFiles,
  pending: PendingWrite,
) => {
  const { keypath, locale } = pending;
  const namespace = pending.namespace || getNamespace(keypath);
  const findFile = (fileLocale: string) =>
    files.find((f) => f.namespace === namespace && f.locale === fileLocale);

  const file = findFile(locale);
  if (file) return file.filepath;

  const source = findFile(Config.sourceLanguage);
  if (!source?.matcher) return;

  const relative = path.relative(source.dirpath, source.filepath);
  return path.join(
    source.dirpath,
    replaceLocale(relative, source.matcher, locale, Global.enabledParserExts),
  );
};

const askForFile = async (
  rootpath: string,
  paths: string[],
  keypath: string,
) => {
  const result = await window.showQuickPick(
    paths.map((i) => ({
      label: `$(file) ${path.basename(i)}`,
      description: path.relative(rootpath, i),
      path: i,
    })),
    {
      placeHolder: i18n.t("prompt.select_file_to_store_key", keypath),
      ignoreFocusOut: true,
    },
  );
  return result?.path;
};

/** Asks once for every file that texts are extracted from. */
const askOncePerFile = async (
  fromPath: string,
  ask: () => Promise<string | undefined>,
) => {
  const cacheKey = "perFilePickingTargets";
  const targets = getCache<Record<string, string | undefined>>(cacheKey, {});
  targets[fromPath] ||= await ask();
  return targets[fromPath];
};

/** Asks once, and uses the answer for all files. */
const askOnce = async (ask: () => Promise<string | undefined>) => {
  const cacheKey = "globalPickingTargets";
  return (
    getCache<string | undefined>(cacheKey) || setCache(cacheKey, await ask())
  );
};

const findMostSimilar = (text: string, paths: string[]) =>
  findBestMatch(text, paths).bestMatch.target;

/**
 * The locale file that a message goes to. Asks the user when it is not clear.
 *
 * @param picked The files that the user picked for a locale, to ask once
 *
 * @returns `undefined` when the user cancels
 */
export const pickLocaleFile = async (
  localeFiles: LocaleFiles,
  pending: PendingWrite,
  picked = new Map<string, string>(),
): Promise<string | undefined> => {
  const { files, localeDirs, rootpath } = localeFiles;
  const { keypath, locale, textFromPath } = pending;

  if (Config.namespace) {
    const filepath = findNamespaceFile(localeFiles, pending);
    if (filepath) return filepath;
  }

  const paths = files.filter((f) => f.locale === locale).map((f) => f.filepath);
  if (paths.length === 1) return paths[0];

  const remember = (filepath: string | undefined) => {
    if (filepath) picked.set(locale, filepath);
    return filepath;
  };

  if (!paths.length)
    return (
      picked.get(locale) ??
      remember(
        await window.showInputBox({
          prompt: i18n.t("prompt.enter_file_path_to_store_key", keypath),
          placeHolder: `path/to/${locale}.json`,
          ignoreFocusOut: true,
        }),
      )
    );

  const ask = () => askForFile(rootpath, paths, keypath);

  switch (Config.targetPickingStrategy) {
    case TargetPickingStrategy.MostSimilar:
      if (textFromPath) return findMostSimilar(textFromPath, paths);
      break;

    case TargetPickingStrategy.MostSimilarByKey: {
      if (!keypath) break;
      const delimiter = Config.namespace ? Global.getNamespaceDelimiter() : ".";
      const [prefix = ""] = keypath.split(delimiter);
      const match = findMostSimilar(`${localeDirs}/${prefix}`, paths);
      if (match.includes(prefix)) return match;
      break;
    }

    case TargetPickingStrategy.FilePrevious:
      if (textFromPath) return await askOncePerFile(textFromPath, ask);
      break;

    case TargetPickingStrategy.GlobalPrevious:
      return await askOnce(ask);
  }

  return picked.get(locale) ?? remember(await ask());
};
