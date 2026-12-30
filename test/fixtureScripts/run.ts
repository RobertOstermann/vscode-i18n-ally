/**
 * Extracts the hard-coded strings of each
 * `test/fixtures/<framework>/<category>/ <name>/input` in VS Code, and compares
 * the files with the ones in `output`.
 *
 * Usage: npm run test:fixtures -- [part of the path of the fixtures]
 */

import chalk from "chalk";
import type { ChangeObject } from "diff";
import { diffLines } from "diff";
import fg from "fast-glob";
import fs from "fs";
import path from "path";

import {
  bundleTest,
  prepareExtension,
  root,
  runInVsCode,
  runParallel,
  tempDirectory,
} from "~/utilities/runInVsCode";

const fixturesDirectory = path.join(root, "test/fixtures");
const [filter = ""] = process.argv.slice(2);

/** Paths like `vue/interpolation/reuse_keys`. */
const fixtures = fg
  .globSync("*/*/*/input", { cwd: fixturesDirectory, onlyDirectories: true })
  .map((input) => path.dirname(input))
  .filter((fixture) => fixture.includes(filter))
  .sort();

const formatDiff = (changes: ChangeObject<string>[]) =>
  changes
    .map(({ added, removed, value }) => {
      if (added) return chalk.red(value.replaceAll(/^/gm, "+ "));
      if (removed) return chalk.green(value.replaceAll(/^/gm, "- "));
      return chalk.gray(value.replaceAll(/^/gm, "  "));
    })
    .join("");

/** Returns what is wrong with the files in `actual`. */
const compare = (expected: string, actual: string) =>
  fg.globSync("**/*.*", { cwd: expected }).flatMap((file) => {
    const actualFile = path.join(actual, file);
    if (!fs.existsSync(actualFile)) return [`${file}: the file is missing`];

    const [a, b] = [path.join(expected, file), actualFile].map(
      (name) => `${fs.readFileSync(name, "utf-8").trim()}\n`,
    ) as [string, string];
    return a === b ? [] : [`${file}:\n${formatDiff(diffLines(a, b))}`];
  });

const testFixture = async (fixture: string, test: string) => {
  const source = path.join(fixturesDirectory, fixture);
  const workspace = path.join(tempDirectory, "fixtures", fixture);
  const [framework = ""] = fixture.split("/");
  fs.cpSync(path.join(source, "input"), workspace, { recursive: true });
  fs.cpSync(
    path.join(fixturesDirectory, framework, ".vscode"),
    path.join(workspace, ".vscode"),
    { recursive: true },
  );

  try {
    await runInVsCode(test, workspace);
    return compare(path.join(source, "output"), workspace);
  } catch (error) {
    return [String(error)];
  }
};

prepareExtension();
const test = await bundleTest("test/fixtureScripts/extract.ts");
const results = await runParallel(fixtures, (fixture) =>
  testFixture(fixture, test),
);

console.log();
for (const [index, fixture] of fixtures.entries()) {
  const problems = results[index] ?? [];
  console.log(problems.length ? chalk.red(`✗ ${fixture}`) : `✓ ${fixture}`);
  for (const problem of problems) console.log(problem);
}
process.exit(!fixtures.length || results.some(({ length }) => length) ? 1 : 0);
