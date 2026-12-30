/**
 * The text to write into the code for a renamed key.
 *
 * The code may only have the end of the key, for example in the scope of a
 * namespace (`useTranslations("home")`) or with `withPrefix`, or write the
 * namespace with a delimiter of its own (`common:title`).
 */
export function getRenamedText(text: string, oldkey: string, newkey: string) {
  if (text === oldkey) return newkey;

  if (oldkey.endsWith(`.${text}`)) {
    const prefix = oldkey.slice(0, -text.length);
    if (newkey.startsWith(prefix) && newkey.length > prefix.length)
      return newkey.slice(prefix.length);
    return newkey;
  }

  // keep the delimiters in the part that stays the same
  if (text.replace(/[:/]/g, ".") === oldkey)
    return Array.from(text.matchAll(/[:/]/g)).reduce(
      (result, { 0: delimiter, index }) =>
        newkey.startsWith(oldkey.slice(0, index + 1))
          ? result.slice(0, index) + delimiter + result.slice(index + 1)
          : result,
      newkey,
    );

  return newkey;
}

/**
 * Moves what is stored for a key, and for the keys inside of it like plurals,
 * to its new name. Returns nothing when there is nothing to move.
 */
export function renameEntries<T>(
  entries: Record<string, T>,
  oldkey: string,
  newkey: string,
): Record<string, T> | undefined {
  const isRenamed = (key: string) =>
    key === oldkey ||
    key.startsWith(`${oldkey}.`) ||
    key.startsWith(`${oldkey}[`);

  const all = Object.entries(entries);
  const renamed = new Map(
    all
      .filter(([key]) => isRenamed(key))
      .map(([key, value]) => [newkey + key.slice(oldkey.length), value]),
  );
  if (oldkey === newkey || !renamed.size) return;

  // the renamed message replaces the one that had the name before
  const kept = all.filter(([key]) => !isRenamed(key) && !renamed.has(key));
  return Object.fromEntries([...kept, ...renamed]);
}
