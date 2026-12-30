import { downloadAndUnzipVSCode, runTests } from "@vscode/test-electron";
import { execFileSync } from "child_process";
import { build } from "esbuild";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

export const root = fileURLToPath(new URL("../..", import.meta.url));
export const tempDirectory = path.join(root, "test/temp");
const extensionDirectory = path.join(tempDirectory, "extension");

/** The oldest version that `engines.vscode` in package.json allows. */
const DEFAULT_VSCODE_VERSION = "1.90.0";

/**
 * Builds the extension, and makes a copy of it that also tells VS Code about
 * the `vue` language. The Vue frameworks only run for `vue` documents, and
 * without an extension that adds the language VS Code opens them as plain
 * text.
 */
export const prepareExtension = () => {
  execFileSync("node", ["scripts/build.ts"], {
    cwd: root,
    stdio: "inherit",
  });

  fs.rmSync(tempDirectory, { recursive: true, force: true });
  fs.mkdirSync(extensionDirectory, { recursive: true });

  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf-8"),
  );
  (manifest.contributes.languages ??= []).push({
    id: "vue",
    extensions: [".vue"],
  });
  fs.writeFileSync(
    path.join(extensionDirectory, "package.json"),
    JSON.stringify(manifest),
  );

  for (const name of ["assets", "dist", "node_modules", "res"])
    fs.symlinkSync(
      path.join(root, name),
      path.join(extensionDirectory, name),
      "junction",
    );
  for (const name of fs.readdirSync(root))
    if (name.startsWith("package.nls"))
      fs.copyFileSync(
        path.join(root, name),
        path.join(extensionDirectory, name),
      );
};

/** Bundles a test, since VS Code cannot load TypeScript. */
export const bundleTest = async (file: string) => {
  const outfile = path.join(
    tempDirectory,
    "tests",
    `${path.basename(file, ".ts")}.cjs`,
  );
  await build({
    entryPoints: [path.join(root, file)],
    outfile,
    bundle: true,
    external: ["vscode"],
    format: "cjs",
    platform: "node",
    target: "node20",
    tsconfig: path.join(root, "tsconfig.json"),
  });
  return outfile;
};

/** How many windows of VS Code are open at the same time. */
const MAX_WINDOWS = Math.min(5, Math.ceil(os.availableParallelism() / 2));

/** Runs `run` for each item, a few at a time. Returns the results in order. */
export const runParallel = async <T, R>(
  items: T[],
  run: (item: T) => Promise<R>,
): Promise<R[]> => {
  const results: R[] = [];
  const queue = Array.from(items.entries());
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift())
      results[next[0]] = await run(next[1]);
  };
  await Promise.all(Array.from({ length: MAX_WINDOWS }, work));
  return results;
};

let vsCode: Promise<string> | undefined;

/** Runs a test in VS Code with `workspace` open. Rejects when it fails. */
export const runInVsCode = async (
  extensionTestsPath: string,
  workspace: string,
  extensionTestsEnv: Record<string, string> = {},
) => {
  // Set in the terminal of VS Code, and makes VS Code start as plain Node.js
  delete process.env.ELECTRON_RUN_AS_NODE;

  vsCode ??= downloadAndUnzipVSCode(
    process.env.VSCODE_VERSION ?? DEFAULT_VSCODE_VERSION,
  );
  const vscodeExecutablePath = await vsCode;

  // Windows that are open at the same time cannot share their data. The path is
  // short, because it is also used for sockets.
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-ally-"));
  try {
    await runTests({
      vscodeExecutablePath,
      extensionDevelopmentPath: extensionDirectory,
      extensionTestsPath,
      extensionTestsEnv,
      launchArgs: [
        workspace,
        "--disable-extensions",
        `--user-data-dir=${userData}`,
      ],
    });
  } finally {
    fs.rmSync(userData, { recursive: true, force: true, maxRetries: 5 });
  }
};
