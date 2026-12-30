/**
 * Generates `package.nls*.json` from `locales/*.json`. VS Code reads them for
 * the strings in package.json, and `src/i18n.ts` for the strings in the code.
 * Messages that are not translated yet fall back to English.
 *
 * The generated files are not committed, the build creates them.
 *
 * Usage: npm run codegen:translations
 */

import { readdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DEFAULT_LOCALE = "en";

const root = fileURLToPath(new URL("../..", import.meta.url));
const localesDirectory = path.join(root, "locales");

function readMessages(locale: string): Record<string, string> {
  const filepath = path.join(localesDirectory, `${locale}.json`);
  return JSON.parse(readFileSync(filepath, "utf-8"));
}

export function generateTranslations() {
  const isGenerated = (name: string) => /^package\.nls\..*json$/.test(name);
  for (const name of readdirSync(root).filter(isGenerated))
    rmSync(path.join(root, name));

  const defaultMessages = readMessages(DEFAULT_LOCALE);
  const locales = readdirSync(localesDirectory)
    .filter((name) => name.endsWith(".json"))
    .map((name) => path.basename(name, ".json"));

  for (const locale of locales) {
    const messages = readMessages(locale);
    for (const [key, message] of Object.entries(defaultMessages))
      messages[key] ||= message;

    const name =
      locale === DEFAULT_LOCALE
        ? "package.nls.json"
        : `package.nls.${locale.toLowerCase()}.json`;
    writeFileSync(path.join(root, name), JSON.stringify(messages, null, 2));
  }

  return locales.length;
}

if (import.meta.main)
  console.log(`Generated ${generateTranslations()} package.nls files`);
