/**
 * Translates the messages that are missing in `locales/*.json` with the
 * `claude` CLI, which has to be installed and logged in. Existing translations
 * stay as they are. What could not be translated stays missing, so it falls
 * back to English and the next run tries it again.
 *
 * Usage: npm run codegen:translations:generate -- [options]
 *
 * --locale <name> only this locale, e.g. fr --model <name> default: sonnet
 * --effort <level> default: low --batch-size <count> most messages for one
 * call, default: 100 --concurrency <count> most calls at the same time,
 * default: 6 --dry-run only list how many messages are missing
 */

import { execFile } from "child_process";
import { readdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { parseArgs, promisify } from "util";

type Messages = Record<string, string>;

const execFileAsync = promisify(execFile);
const TIMEOUT = 10 * 60 * 1000;
/** Existing translations to send along, so the words stay the same. */
const EXAMPLE_COUNT = 60;

const { values: options } = parseArgs({
  options: {
    locale: { type: "string" },
    model: { type: "string", default: "sonnet" },
    effort: { type: "string", default: "low" },
    "batch-size": { type: "string", default: "100" },
    concurrency: { type: "string", default: "6" },
    "dry-run": { type: "boolean", default: false },
  },
});
const batchSize = Number(options["batch-size"]);
const concurrency = Number(options.concurrency);
if (!(batchSize >= 1) || !(concurrency >= 1))
  throw new Error("--batch-size and --concurrency must be 1 or more");

const directory = fileURLToPath(new URL("../../locales", import.meta.url));
const getFile = (locale: string) => path.join(directory, `${locale}.json`);
const readMessages = (locale: string): Messages =>
  JSON.parse(readFileSync(getFile(locale), "utf-8"));

const english = readMessages("en");
const locales = readdirSync(directory)
  .filter((file) => file.endsWith(".json") && file !== "en.json")
  .map((file) => path.basename(file, ".json"))
  .filter((locale) => !options.locale || locale === options.locale);
if (!locales.length) throw new Error(`There is no locale ${options.locale}`);

/** Everything that code or VS Code replaces, so it has to stay the same. */
const getPlaceholders = (message: string) =>
  (message.match(/\{\w+\}|\$\([\w-]+\)|`[^`]+`/g) ?? []).sort().join(" ");

const buildPrompt = (locale: string, batch: Messages, examples: Messages[]) =>
  `Translate the values of this JSON object from English to the locale "${locale}".
They are texts of "i18n Ally", a VS Code extension to manage the translations of software projects: buttons, tooltips, settings and messages.

- Keep every key as it is, a key tells where the text is used.
- Keep placeholders like {0} or {fileName}, icons like $(warning), \`code\`, file names, setting names, product names and line breaks.
- A "key" is the name of a message, a "locale" is a language of the project, and "source" is the language that others are translated from.
- Buttons and tooltips are short.
- Use the same words and the same form of address (formal or informal) as the existing translations.

Answer only with the JSON object.

Existing translations:
${JSON.stringify(examples)}

Translate:
${JSON.stringify(batch, null, 2)}`;

const askClaude = async (prompt: string) => {
  const { stdout } = await execFileAsync(
    "claude",
    [
      ...["-p", prompt, "--output-format", "json"],
      ...["--model", options.model, "--effort", options.effort],
      ...["--system-prompt", "You are a professional software translator."],
      // nothing but the prompt, which makes a call much cheaper
      ...["--tools", "", "--strict-mcp-config", "--setting-sources", ""],
      ...["--disable-slash-commands", "--no-session-persistence"],
    ],
    {
      maxBuffer: 10 * 1024 * 1024,
      timeout: TIMEOUT,
      env: { ...process.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" },
    },
  );
  const { result, total_cost_usd: cost = 0 } = JSON.parse(stdout) as {
    result: string;
    total_cost_usd?: number;
  };
  const json = /\{[\s\S]*\}/.exec(result)?.[0];
  if (!json) throw new Error("There is no JSON in the answer");
  return { answer: JSON.parse(json) as Record<string, unknown>, cost };
};

interface Job {
  locale: string;
  batch: Messages;
  examples: Messages[];
}

const jobs: Job[] = locales.flatMap((locale) => {
  const messages = readMessages(locale);
  const keys = Object.keys(english);
  const missing = keys.filter((key) => !messages[key]);
  console.log(`${locale}: ${missing.length} missing`);

  // short texts have the words that matter
  const examples = keys
    .filter((key) => messages[key] && messages[key] !== english[key])
    .sort((a, b) => english[a]!.length - english[b]!.length)
    .slice(0, EXAMPLE_COUNT)
    .map((key) => ({ [english[key]!]: messages[key]! }));

  return Array.from(
    { length: Math.ceil(missing.length / batchSize) },
    (_, index) => ({
      locale,
      examples,
      batch: Object.fromEntries(
        missing
          .slice(index * batchSize, (index + 1) * batchSize)
          .map((key) => [key, english[key]!]),
      ),
    }),
  );
});

let totalCost = 0;
let failed = 0;

const runJob = async ({ batch, examples, locale }: Job) => {
  const count = Object.keys(batch).length;
  try {
    const { answer, cost } = await askClaude(
      buildPrompt(locale, batch, examples),
    );
    totalCost += cost;

    const translated = Object.entries(batch).flatMap(([key, source]) => {
      const text = answer[key];
      if (
        typeof text === "string" &&
        text &&
        getPlaceholders(text) === getPlaceholders(source)
      )
        return [[key, text] as const];
      console.warn(`${locale}: no valid translation for "${key}"`);
      failed += 1;
      return [];
    });

    // read it again, another batch may have changed it
    const messages = {
      ...readMessages(locale),
      ...Object.fromEntries(translated),
    };
    const sorted = Object.fromEntries(
      Object.keys(english)
        .filter((key) => messages[key])
        .map((key) => [key, messages[key]]),
    );
    writeFileSync(getFile(locale), `${JSON.stringify(sorted, null, 2)}\n`);
    console.log(`${locale}: translated ${translated.length} of ${count}`);
  } catch (error) {
    failed += count;
    console.error(`${locale}: ${count} messages failed`, error);
  }
};

if (!options["dry-run"]) {
  const queue = [...jobs];
  const work = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await runJob(job);
  };
  await Promise.all(Array.from({ length: concurrency }, work));

  console.log(`\nCost: $${totalCost.toFixed(2)}`);
  if (failed) {
    console.error(`${failed} messages are not translated, run this again`);
    process.exit(1);
  }
}
