# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A public VS Code extension (`i18n-ally-ostermann`, publisher `RobertOstermann`), a fork of [lokalise/i18n-ally](https://github.com/lokalise/i18n-ally). It shows, edits, extracts, translates and reviews the messages of a project, for many i18n frameworks and file formats.

## Commands

- `npm run build`: bundle `src/extension.ts` to `dist/extension.cjs`, bundle the editor (`webview/`) to `dist/webview/`, and generate `package.nls*.json`, through `scripts/build.ts`. `-- --minify` and `-- --watch` are supported.
- `npm run watch`: rebuild on change. Press F5 ("Run Extension") to launch a development host with `examples/by-frameworks/react-i18next` open.
- `npm run ts:check`: type check with TypeScript 7, for the extension and for `webview/` (its own `tsconfig.json`, with the DOM types).
- `npm run lint` / `npm run fix`: ESLint (Prettier runs through ESLint).
- `npm test`: unit tests (Vitest). `npm run test:watch` re-runs on change.
- `npm run test:e2e`: tests in a real VS Code (the oldest supported version, `VSCODE_VERSION` picks another). `-- vueI18n` runs one. `npm run test:fixtures` does the same for the extraction of hard-coded strings. See [test/README.md](../test/README.md).
- `npm run codegen:translations:generate`: translates the messages that are missing in `locales/` with the `claude` CLI. `-- --dry-run` only lists them.
- `npm run validate:translations`: checks the keys and placeholders in `locales/`. `npm run codegen:flags` updates `src/utils/flags.ts` after a change in `res/flags`.
- `npm run checks`: the same checks as the PR workflow, except the tests in VS Code and the audit (`npm run audit`). Run it before finishing work. `-- --fix` fixes what it can.
- `npx @vscode/vsce package`: build a `.vsix` for local testing. Not with `--no-dependencies`, see below.

## Structure

- `src/extension.ts`: `activate` / `deactivate`. Runs the modules (`ExtensionModule`) of `commands`, `editor` and `views`, which return their disposables.
- `src/core/`: the state. `Config` (settings), `Global` (enabled frameworks and parsers, the loader of the workspace), `CurrentFile` (the loader of the open file), `KeyDetector` (keys in a document), `Analyst` (usages), `Translator`, `Review`, and `loaders/` (locale files, Vue single file components). `nodes.ts` has the tree of messages.
- `src/frameworks/`: one class per i18n framework: how to detect it, find its keys, and write a key into the code. Registered in `index.ts`.
- `src/parsers/`: one class per file format. `src/tagSystems/`: locale names. `src/translators/`: translation engines.
- `src/extraction/`: finds hard-coded strings in scripts and templates.
- `src/commands/`, `src/editor/` (annotations, hovers, completions, problems, ...), `src/views/` (the tree views).
- `src/webview/`: the host side of the editor (panel, and the page with its Content Security Policy). `src/protocol/` handles its messages. `protocol/messages.ts` has the types that both sides share.
- `webview/`: the editor. React 19, Tailwind 4, shadcn-style components over Base UI (`components/ui/`). It runs in a browser, so it must not import `vscode` or node modules, only types and pure code from `src`. `lib/editorState.ts` is the pure state, `lib/keyList.ts` the list of keys, and `lib/store.ts` connects them to the extension. Its texts come from the extension: `useTranslate()("editor.empty")`.
- `locales/`: the messages of the extension itself. `en.json` is the source, other locales fall back to it. `package.nls*.json` is generated from it and not committed.
- `examples/`: sample projects, also used by the E2E tests.

## Conventions

- Use npm only (`save-exact` is on, so versions are pinned). Node is pinned in `.nvmrc`.
- Imports use the `@/` alias. Same-folder relative imports are allowed. No default exports (except config files). File names are camelCase, and PascalCase for files with JSX.
- `Config`, `Global` and `CurrentFile` import each other. Never read them at the top level of a module, only in functions: the module may not be loaded yet.
- Tree items (`src/views/items/`) set their fields in the constructor. Do not override a field of a base class with an accessor. A change shows after a refresh, which creates new items.
- Users' settings and files depend on the exact behavior. Setting names (`i18n-ally.*`), command ids and the format of written files must not change without a reason.
- Text for users goes through `i18n.t("key", ...args)` with the message in `locales/en.json`, and `%key%` in `package.json`.
- The colors of the editor come from the VS Code theme (`webview/styles.css`). Its page allows no inline styles or scripts.
- Unit tests are in `test/unit/` or next to the code in `webview/`, with `vscode` replaced by `test/mocks/vscode.ts`. `test/unit/project.ts` opens a temporary project with the real loader, parsers and frameworks. What needs VS Code is tested in `test/e2e/`. Add a test with every change in behavior.
- Update `CHANGELOG.md` for user-facing changes, under a version with a date (`## [1.2.3] - YYYY-MM-DD`), never `[Unreleased]`.
- Do not commit unless asked.

## Dependencies

Everything is bundled and a dev dependency, except `ts-node` and `typescript`. They load `.js` and `.ts` locale files in a process of their own (`src/parsers/ecmascript.ts`), so they ship in `node_modules`, and `.vscodeignore` drops what they do not need.

The build uses `keepNames`, because `php-parser` finds its classes by name.

These packages are held on purpose, a newer version changes behavior:

| Package          | Why                                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `ts-node` 9      | 10 refuses `.mjs` files, and `.ts` and `.js` files of projects with `"type": "module"`              |
| `js-yaml` 4      | 5 renames options that users set in `i18n-ally.parserOptions`, and reads dates and `<<` differently |
| `bcp-47` 2       | 3 changes the case of locales (`zh-cn` to `zh-CN`), so other files are read and written             |
| `iconv-lite` 0.7 | 1 drops characters in some encodings (EUC-JP, Big5)                                                 |
| `typescript` 6   | ESLint and the editor need it. `typescript-7` runs `ts:check`                                       |
| `@types/vscode`  | Must match `engines.vscode`                                                                         |
