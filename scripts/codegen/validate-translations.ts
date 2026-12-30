/**
 * Checks the messages of the extension:
 *
 * - Every `%key%` in package.json and every `i18n.t("key")` in the code exists in
 *   `locales/en.json`
 * - The other locales have no keys that English does not have
 * - Translations use the same `{0}` placeholders as English
 *
 * Missing translations are only counted, because they fall back to English.
 *
 * Usage: npm run validate:translations
 */

import { readdirSync, readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const readJson = (file: string): Record<string, string> =>
  JSON.parse(readFileSync(path.join(root, file), "utf-8"));

const errors: string[] = [];
const english = readJson("locales/en.json");

const placeholders = (message: string) =>
  Array.from(new Set(message.match(/\{\d+\}/g)))
    .sort()
    .join(" ");

// package.json
const manifest = readFileSync(path.join(root, "package.json"), "utf-8");
for (const [, key] of manifest.matchAll(/"%([^%"]+)%"/g))
  if (key && !(key in english))
    errors.push(`package.json: unknown key "${key}"`);

// code
for (const directory of ["src", "webview"]) {
  const files = readdirSync(path.join(root, directory), { recursive: true })
    .map(String)
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."));
  for (const file of files) {
    const code = readFileSync(path.join(root, directory, file), "utf-8")
      // comments may hold examples
      .replaceAll(/^\s*(?:\/\/|\*).*$/gm, "");
    const usages = code.matchAll(
      /(?:\bt\(\s*|\/\*\s*i18n\s*\*\/\s*)"([\w.]+)"/g,
    );
    for (const [, key] of usages)
      if (key && !(key in english))
        errors.push(`${directory}/${file}: unknown key "${key}"`);
  }
}

// locales
const missing: string[] = [];
for (const file of readdirSync(path.join(root, "locales"))) {
  if (file === "en.json" || !file.endsWith(".json")) continue;
  const messages = readJson(`locales/${file}`);

  for (const [key, message] of Object.entries(messages)) {
    const source = english[key];
    if (source === undefined) errors.push(`${file}: unknown key "${key}"`);
    else if (message && placeholders(message) !== placeholders(source))
      errors.push(`${file}: placeholders of "${key}" differ from English`);
  }

  const count = Object.keys(english).filter((key) => !messages[key]).length;
  if (count) missing.push(`${path.basename(file, ".json")} (${count})`);
}

if (missing.length)
  console.log(`Not translated yet, English is used: ${missing.join(", ")}`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("The translations are valid");
