/**
 * Bundles the extension with esbuild into `dist/extension.cjs`, and the editor
 * webview (React and Tailwind) into `dist/webview/`. It also generates the
 * `package.nls*.json` files, which hold every message of the extension.
 *
 * Usage: npm run build -- [options]
 *
 * Options:
 *
 * - --minify: Minify the output (used by `vscode:prepublish`)
 * - --watch: Rebuild when a source file changes
 *
 * With --watch it is a development build, which has a button to reload the editor.
 */

import type { BuildOptions, Plugin } from "esbuild";
import { execFileSync, spawn } from "child_process";
import { build, context } from "esbuild";
import { rmSync } from "fs";
import { createRequire, isBuiltin } from "module";
import { fileURLToPath } from "url";

import { generateTranslations } from "./codegen/generate-translations.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const isMinify = process.argv.includes("--minify");
const isWatch = process.argv.includes("--watch");
const environment = isWatch ? "development" : "production";

/**
 * `@vue/compiler-sfc` has `require` calls for some 40 template engines, for
 * `<template lang="...">`. They are no dependencies of it, and we only read the
 * `<i18n>` blocks, so leave them out (also `react-dom`, which is installed).
 */
const templateEngines: Plugin = {
  name: "template-engines",
  setup(pluginBuild) {
    const { dependencies } = createRequire(import.meta.url)(
      "@vue/compiler-sfc/package.json",
    ) as { dependencies: Record<string, string> };

    pluginBuild.onResolve({ filter: /^[^./]/ }, ({ importer, path }) => {
      const isEngine =
        /@vue[\\/]compiler-sfc[\\/]dist/.test(importer) &&
        !(path in dependencies) &&
        !isBuiltin(path);
      return isEngine ? { path, external: true } : undefined;
    });
  },
};

const options: BuildOptions = {
  absWorkingDir: root,
  entryPoints: ["src/extension.ts"],
  // `.cjs`, because package.json says `"type": "module"` (for the scripts), and
  // VS Code needs CommonJS. With `.js` the extension fails to load.
  outfile: "dist/extension.cjs",
  bundle: true,
  // The extension host provides `vscode`
  external: ["vscode"],
  format: "cjs",
  platform: "node",
  target: "node20",
  define: { "process.env.I18N_ALLY_ENV": JSON.stringify(environment) },
  // `php-parser` finds the classes of its syntax tree by their name, so they must
  // not be renamed (without this, every PHP locale file fails to load)
  keepNames: true,
  minify: isMinify,
  sourcemap: !isMinify,
  logLevel: "info",
  plugins: [templateEngines],
};

/** The editor: React code for a webview, which runs in a browser. */
const webviewOptions: BuildOptions = {
  absWorkingDir: root,
  entryPoints: ["webview/Main.tsx"],
  outfile: "dist/webview/main.js",
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  tsconfig: "webview/tsconfig.json",
  define: {
    "process.env.NODE_ENV": isMinify ? '"production"' : '"development"',
  },
  minify: isMinify,
  sourcemap: !isMinify,
  logLevel: "info",
};

const tailwindArguments = [
  "-i",
  "webview/styles.css",
  "-o",
  "dist/webview/main.css",
  ...(isMinify ? ["--minify"] : []),
];
const tailwindBinary = `${root}node_modules/.bin/tailwindcss`;

rmSync(`${root}dist`, { recursive: true, force: true });
generateTranslations();

if (isWatch) {
  const watchContext = await context(options);
  const webviewContext = await context(webviewOptions);
  await Promise.all([watchContext.watch(), webviewContext.watch()]);
  // Tailwind builds once and then keeps watching
  const tailwind = spawn(tailwindBinary, [...tailwindArguments, "--watch"], {
    cwd: root,
    stdio: "inherit",
  });
  process.on("exit", () => tailwind.kill());
  console.log("Watching for changes...");
} else {
  await Promise.all([build(options), build(webviewOptions)]);
  execFileSync(tailwindBinary, tailwindArguments, {
    cwd: root,
    stdio: "inherit",
  });
}
