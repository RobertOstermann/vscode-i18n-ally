/**
 * Runs the `*.e2e.ts` tests in VS Code, each with a copy of an example open.
 *
 * Usage: npm run test:e2e -- [names of the tests, e.g. vueI18n]
 */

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

const names = process.argv.slice(2);

/** `vueI18n` is about `examples/by-frameworks/vue-i18n`. */
const getExample = (name: string) => {
  const folder = name.replaceAll(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
  const paths = ["by-frameworks", "by-features"].map((type) =>
    path.join(root, "examples", type, folder),
  );
  const example = paths.find((file) => fs.existsSync(file));
  if (!example) throw new Error(`There is no example ${folder}`);
  return example;
};

const tests = fs
  .readdirSync(path.join(root, "test/e2e"))
  .filter((file) => file.endsWith(".e2e.ts"))
  .map((file) => path.basename(file, ".e2e.ts"))
  .filter((name) => !names.length || names.includes(name));

prepareExtension();

const results = await runParallel(tests, async (name) => {
  const example = getExample(name);
  const workspace = path.join(tempDirectory, "e2e", path.basename(example));
  fs.cpSync(example, workspace, { recursive: true });

  try {
    const test = await bundleTest(`test/e2e/${name}.e2e.ts`);
    await runInVsCode(test, workspace, {
      SNAPSHOT_FILE: path.join(
        root,
        `test/e2e/snapshots/${path.basename(example)}.json`,
      ),
    });
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
});
const failed = tests.filter((_, index) => !results[index]);

console.log(
  failed.length
    ? `\nFailed: ${failed.join(", ")}`
    : `\nAll ${tests.length} E2E tests passed`,
);
process.exit(failed.length ? 1 : 0);
