/** A small `describe` and `it`, for the tests that run inside VS Code. */

import assert from "assert";
import fs from "fs";

type Test = { name: string; run: () => Promise<void> | void };

const tests: Test[] = [];
let suite = "";

export const describe = (name: string, define: () => void) => {
  suite = name;
  define();
};

export const it = (name: string, run: Test["run"]) => {
  tests.push({ name: `${suite} > ${name}`, run });
};

/** Compares with `snapshots/<example>.json`, see the README of the tests. */
export const matchSnapshot = (name: string, value: unknown) => {
  const { SNAPSHOT_FILE: file, UPDATE_SNAPSHOTS: isUpdate } = process.env;
  if (!file) throw new Error("SNAPSHOT_FILE is not set");

  const snapshots = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf-8"))
    : {};
  // drops what JSON cannot hold, like the snapshot
  const actual: unknown = JSON.parse(JSON.stringify(value));

  if (isUpdate) {
    snapshots[name] = actual;
    fs.writeFileSync(file, `${JSON.stringify(snapshots, null, 2)}\n`);
    return;
  }

  assert.deepStrictEqual(actual, snapshots[name]);
};

const TEST_TIMEOUT = 30_000;

/** Fails when a test hangs, for example because VS Code asks for something. */
const runWithTimeout = async (run: Test["run"]) => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out")), TEST_TIMEOUT);
  });
  try {
    await Promise.race([run(), timeout]);
  } finally {
    clearTimeout(timer);
  }
};

/** VS Code calls this. */
export const runTests = async () => {
  let failed = 0;
  for (const { name, run } of tests) {
    const start = Date.now();
    try {
      await runWithTimeout(run);
      console.log(`  ✓ ${name} (${Date.now() - start} ms)`);
    } catch (error) {
      failed += 1;
      console.error(`  ✗ ${name}`);
      console.error(error);
    }
  }
  if (!tests.length) throw new Error("There are no tests");
  if (failed) throw new Error(`${failed} of ${tests.length} tests failed`);
};
