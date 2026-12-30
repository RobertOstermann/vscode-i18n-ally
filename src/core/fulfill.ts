import { CurrentFile } from "./currentFile";
import { Global } from "./global";
import type { PendingWrite } from "./types";

/** Value written for keys that are missing in a locale. */
const FULFILL_VALUE = "";

/** Writes that add empty translations for `keys` to a locale. */
export function getFulfillWrites(
  locale: string,
  keys: string[],
): PendingWrite[] {
  return keys.map((key) => ({
    locale,
    value: FULFILL_VALUE,
    filepath: CurrentFile.loader.getFilepathByKey(key, locale),
    keypath: key,
  }));
}

/**
 * Writes that add empty translations for every key that is missing in one of
 * the visible locales.
 *
 * @param extraKeys Keys that do not exist yet in any locale
 */
export function getFulfillAllWrites(extraKeys: string[] = []) {
  const loader = CurrentFile.loader;
  return Global.visibleLocales.flatMap((locale) => {
    const keys = Array.from(new Set([...loader.keys, ...extraKeys]));
    return getFulfillWrites(
      locale,
      loader.getCoverage(locale, keys).missingKeys,
    );
  });
}
