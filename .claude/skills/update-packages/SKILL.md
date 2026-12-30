---
name: update-packages
description: >-
  Update this VS Code extension's npm packages. Finds outdated packages, bumps
  them to their latest versions (except the held ones: typescript, typescript-7,
  @types/vscode, ts-node, js-yaml, bcp-47, iconv-lite, and anything blocked by a
  peer range), runs npm audit fix,
  makes the code changes the new versions need (breaking APIs, lint autofixes),
  checks the vsce and ovsx versions in the release workflow, verifies with
  ts:check, lint, tests (also in VS Code), translations, build, and a packaged .vsix, and stages
  the result without committing. Use when asked to update, upgrade, bump, or
  refresh packages or dependencies, fix npm audit vulnerabilities, or check
  what's outdated, even if the user just says "deps" or "package updates".
argument-hint: "[optional: specific packages, or 'patch'/'minor' to skip majors]"
---

# Update packages

Bring `package.json` and `package-lock.json` up to date, leave the extension working on the new versions, and stage everything for the user to review and commit. `.claude/CLAUDE.md` is the source of the house rules below; when they disagree, CLAUDE.md wins.

The user commits. Stage the changes; don't commit, push, tag, publish, or open a PR, and don't bump `version` in `package.json` (that's the user's release step).

If the user only asks what's outdated, do step 2, report, and stop.

`dependencies` holds only `ts-node` and `typescript`, which ship in `node_modules` and load the `.js` and `.ts` locale files of users. But most dev dependencies reach users too, because they are bundled: everything that `src/` imports (the parsers of file formats, Babel, `@vue/compiler-sfc`, `lodash`, `axios`, ...) and everything that `webview/` imports (`react`, `react-dom`, `@base-ui/react`, `class-variance-authority`, `cn`, `lucide-react`, and the CSS from `@tailwindcss/cli`). Below, these are the **shipped** packages. `esbuild` isn't bundled, but it produces everything that is. The rest only builds, lints, and tests. Keep every package in its current section.

## What never gets updated

| Package                      | Why                                                                                                                                                                                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript`, `typescript-7` | Held. `typescript` (6) runs ESLint and the editor, and ships with the extension; `typescript-7` (an `npm:` alias) runs `ts:check`.                                                                                                                  |
| `@types/vscode`              | Must match the minimum in `engines.vscode`. A newer one would allow APIs that the oldest supported VS Code lacks, and `vsce package` refuses it. It moves only when the user raises `engines.vscode`, which drops older VS Code versions for users. |

| `ts-node` | 9.1.1. Version 10 refuses `.mjs` files, and `.ts` and `.js` files of projects with `"type": "module"`. |
| `js-yaml` | 4 (the `v4-legacy` tag). Version 5 renames `dump` options that users set in `i18n-ally.parserOptions`, and drops merge keys and timestamps from the default schema. |
| `bcp-47` | 2. Version 3 changes the case of locales (`zh-cn` to `zh-CN`), so other locale files are read and written. |
| `iconv-lite` | 0.7. Version 1 drops characters in some encodings (EUC-JP, Big5), which loses text of users. |

Newer patches within these lines are fine (`npm view <name> versions`).

If the user asks to move a held package, do it as its own step and treat it as a major. To hold another package, add it to `HELD` in `scripts/outdated.mts` and to this table with the reason.

Peer ranges hold back other packages too. A new version can't be installed when its own peer range excludes something that stays installed (an ESLint plugin that needs a newer eslint). It also can't be installed when a package that stays put lists it as a peer with a range the new version falls outside. Leave it on its current version and list it in the summary as blocked, with the peer range and who sets it. Don't use `--force` or `--legacy-peer-deps` to get around a peer conflict, because they install a combination nobody has tested.

`@types/node` follows the Node version in `.nvmrc`, not the newest Node: the newest release on the same major whose minor is no higher than `.nvmrc`'s, so the types never describe APIs the pinned Node lacks. Not every Node minor gets a types release, so it can sit on an older minor. When `@types/node` is ahead of `.nvmrc`, the script shows a `downgrade`; install it like any other update. Don't change `.nvmrc` or `engines.node` as part of an update.

## 1. Check the starting point

1. `git status --short`. If there are uncommitted changes, note which files they touch so you can leave them out when staging, and tell the user at the end that they weren't staged. Don't stash or discard them. If `package.json` or `package-lock.json` are already dirty, ask the user before going on: their change and yours would end up in the same files.
2. `node --version` must match `.nvmrc` exactly, because the `preinstall` script fails any install on another version. If it doesn't, stop and tell the user to switch (`nvm use`), since every later step needs an install.
3. If the user named specific packages, or asked for patch/minor only, narrow everything below to that.

## 2. List what's outdated

Run the bundled script (it finds the repo root from its own location, so any folder works):

```sh
node .claude/skills/update-packages/scripts/outdated.mts
```

It looks up each package's `latest` dist-tag one at a time with `npm view`, so one failed lookup is reported instead of failing the whole list. For each outdated package it prints its section, the current version, the target, the bump (patch/minor/major, counting a `0.x` minor as major), and a note. The note is `held` for the packages above, a lookup failure, or the peer conflicts that block the target, checked against what the whole update would leave installed (so packages updated together don't flag each other, and a blocked package blocks what needs its new version):

- `needs <peer> <range>`: the target's own peer range excludes what will be installed.
- `<owner>@<version> wants <range>`: a direct dependency that stays put lists this package as a peer, and the target falls outside its range.

The script reads `<owner>` peers from `package-lock.json` for direct dependencies only, so a transitive package's peer conflict shows up first as an `ERESOLVE` warning from `npm install` (step 4). It also doesn't report a peer that isn't installed at all; see the ESLint family in step 3. Pass `--json` for machine-readable output.

Two tools are pinned outside `package.json`, in `.github/workflows/release.yml`: `@vscode/vsce` (used twice) and `ovsx`. Compare them with `npm view @vscode/vsce version` and `npm view ovsx version`. They are run with `npx` and stay out of `package.json` on purpose, because vsce brings packages that failed the audit.

## 3. Plan the updates

Sort the list into batches and show the plan to the user before installing anything that takes real work:

- **Patch and minor:** one batch. These rarely break anything.
- **Majors:** one at a time (or one family at a time, below), each with its own install and check, so a failure points at one package.
- **Blocked or held:** not installed. They go in the summary with the reason.

Update **families together**, because their packages are released or tested as a set:

- `react`, `react-dom` (always the same version), `@types/react`, `@types/react-dom`
- `eslint`, `prettier`, `@ostermann/config`

`@ostermann/config` brings the ESLint and Prettier plugins, at exact versions. Before a new eslint or prettier major, check its peer ranges (`npm view @ostermann/config@<version> peerDependencies`).

For each major, read what changed before installing: the package's changelog, GitHub release notes (`gh release list -R <owner>/<repo>`, `gh release view <tag> -R <owner>/<repo>`), or migration guide. Note the breaking changes that touch this repo, then `grep` for the affected APIs in `src/`, `webview/`, `test/`, `scripts/`, and the config files. If a major needs a large or risky migration (a rewrite across many files, a changed behavior that only shows in the running extension), don't do it silently. Ask the user whether to include it, or leave it out and list it as deferred, with what it would take.

Be most careful with what the checks can't see:

- **The parsers** (`yaml`, `ini`, `json5`, `properties`, `pofile`, `php-array-parser`, `json-stable-stringify`, `fluent-vue-cli`, `iconv-lite`). They read and write the files of users. Before and after a new version, load and save the files in `examples/` and compare the results and the offsets of `parseAST`: they must stay the same.
- **`change-case`, `limax`.** They make the keys of extracted strings. Compare their results for some texts too.
- **`@babel/*`, `htmlparser2`, `@vue/compiler-sfc`.** They find hard-coded strings and `<i18n>` blocks by offset. The unit tests, the snapshots and `npm run test:fixtures` cover them. Don't update a snapshot to get a new version through.
- **The webview packages.** Nothing tests how the editor renders, so a broken button or style passes every check.
- **`esbuild`.** The output must stay CommonJS for the extension (`dist/extension.cjs`), keep `keepNames`, and keep the targets in `scripts/build.ts`, which match the oldest supported VS Code.

Install only stable versions (npm's `latest` dist-tag). Never move to a prerelease (`-beta`, `-rc`, `-next`) unless the user asks.

**If the plan touches a shipped package or `esbuild`**, record the bundle sizes before installing anything, to compare in step 6:

```sh
npm run build -- --minify && wc -c dist/extension.cjs dist/webview/main.js dist/webview/main.css
```

## 4. Install

```sh
npm install <name>@<version> <name>@<version> ...
```

`.npmrc` sets `save-exact=true`, so versions are pinned without `^`/`~`, and npm keeps each package in its current section. A new dev dependency needs `--save-dev`. After each install, check that `package.json` shows exact versions and that nothing held moved.

If an install fails on a peer conflict, or prints `ERESOLVE overriding peer dependency` / `Could not resolve dependency` warnings, read which package wants what. Warnings that name a package the same install is replacing (the old version's own dependencies) go away with it, so ignore those. For any other conflict, drop the package that caused it (and list it as blocked) or add its family partner to the same install. For a major, `npm install <name>@<version> --dry-run` shows these warnings without touching anything. Don't reach for `--force`.

For `@vscode/vsce` and `ovsx`, edit the versions in `.github/workflows/release.yml`, keeping both `@vscode/vsce` lines the same. Read the release notes first: the publish steps can't be tested locally.

## 5. Audit

```sh
npm audit fix
npm run audit
```

Plain `npm audit fix` only, never `--force`, which can install breaking majors (including typescript) on its own. `npm run audit` prints a summary of what's left, and the PR workflow fails on it. For each remaining advisory, say in the summary which package it's in, whether it's direct or transitive, whether it ships to users or is dev-only, and what would fix it (a major you deferred, an upstream release that doesn't exist yet). Don't add an `overrides` entry, or an ID to `IGNORED_VULNERABILITIES`, unless the user agrees to it.

## 6. Make the code changes

Run the checks and fix what they find:

```sh
npm run ts:check
npm run fix        # eslint --fix; new plugin rules and Prettier changes often autofix
npm run lint
npm test
npm run validate:translations
npm run test:e2e
npm run test:fixtures
npm run build
```

`npm run fix` rewrites files across the repo. If the user had uncommitted changes, run `npx eslint --fix <files>` on the files that were clean instead, so their work isn't reformatted.

`npm run checks` runs the same checks in parallel, apart from the audit and the tests in VS Code (`test:e2e` and `test:fixtures`, which open windows).

Fix failures in the code, following the repo's conventions, rather than suppressing them. Don't add `// @ts-expect-error`, `eslint-disable`, or `as any` to get a new version through, and don't pin a package back to dodge a fix you could make. If a failure can't be fixed properly, revert that one package to its old version, record why in the summary, and keep the rest.

Then check that the extension still packages, with the version from `release.yml`:

```sh
npx --yes @vscode/vsce@<version> package -o "$(mktemp -d)/i18n-ally-ostermann.vsix"
```

It should list `dist/`, `assets/`, `res/`, the `package.nls*` files, the docs, and from `node_modules` only `typescript`, `ts-node` and the packages that `ts-node` needs. When `ts-node` moved, check that they are all there. It leaves a minified build in `dist/` (git-ignored): compare its sizes with step 3 and explain a clear jump (a second copy of React, an icon set that no longer tree-shakes).

Also check for these, depending on what changed:

- **Any webview package:** the page's Content Security Policy has no `unsafe-inline`. A version that starts injecting `<style>` tags or `style="..."` strings builds fine and then renders wrong. Don't loosen the policy in `src/webview/html.ts` for it.
- **`@tailwindcss/cli`:** it brings its own `tailwindcss`, which `webview/styles.css` imports and `eslint-plugin-better-tailwindcss` reads. Run `npm ls tailwindcss` and check there is a single version, matching the CLI.
- **`tsx`, `chalk`, `@vscode/test-electron`, `diff`:** used by `scripts/` (which ESLint ignores) and the runners in `test/`. Run what uses them.
- **`typescript`:** run `npm run test:e2e -- jsParser`. A new version can report new problems about compiler options, see `src/parsers/ecmascript.ts`.
- **New lint rules from a plugin update:** if the autofix changed many files in one mechanical way, mention it in the summary so the reviewer knows the diff is mostly autofix. If a new rule flags a lot of code that the repo's conventions treat as fine, ask before turning it off in `eslint.config.js`.
- **Documented versions:** `.claude/CLAUDE.md` names some libraries by major (`React 19`, `Tailwind 4`, `TypeScript 7`). Update whatever the new versions made wrong.

Before you finish, look for stray `console.*` calls you added while debugging.

## 7. Changelog

`CHANGELOG.md` is for user-facing changes, so most updates need no line. Add one only when users would notice: a visible change in the editor, a fixed bug, or a security fix in a shipped package.

There is never an `[Unreleased]` section. If the top entry's version is newer than `version` in the committed `package.json`, it isn't released yet: add the line there. Otherwise don't add a version heading yourself; propose the line in the summary for the user's next version. If `CHANGELOG.md` was dirty before you started, propose the line instead of editing it.

## 8. Stage

Stage only what this update changed: `package.json`, `package-lock.json`, `release.yml`, the code and config fixes, and doc updates. Use explicit paths (`git add <file> ...`), not `git add -A`, so files that were already dirty before you started stay unstaged. If a fix had to go in one of those dirty files, leave that file unstaged and say so. Then show `git diff --cached --stat`.

Don't commit.

## 9. Report

End with a summary the user can paste into a commit message or PR, in this shape:

```markdown
## Updated

| Package                    | From   | To     | Notes                                       |
| -------------------------- | ------ | ------ | ------------------------------------------- |
| react (+ family)           | 19.3.1 | 19.4.0 | Shipped                                     |
| htmlparser2                | 12.0.0 | 13.0.0 | Major: <what broke and which files changed> |
| @vscode/vsce (release.yml) | 4.1.1  | 4.2.0  |                                             |

## Not updated

| Package    | Latest  | Why                                               |
| ---------- | ------- | ------------------------------------------------- |
| typescript | 7.1.2   | Held                                              |
| eslint     | 10.17.0 | Blocked: eslint-plugin-foo 7.37.5 wants eslint ^9 |
| ini        | 8.0.0   | Deferred: <what it would take>                    |

## Audit

`npm audit fix` resolved N advisories. Remaining: … (or "none").

## Code changes

- What changed for which package, and why.

## Shipped to users

- Updates to shipped packages, bundle sizes before and after, and the changelog line (added, or proposed). "None" if only tooling moved.

## Checks

ts:check ✅ lint ✅ test ✅ test:e2e ✅ test:fixtures ✅ translations ✅ build ✅ package ✅ (with output for any failure)

## Check in the development host (F5)

- What to click through, based on what changed (e.g. the editor in a light and a dark theme, annotations and hovers in a file, extracting a string, a translation).
```

Report results faithfully: if a check fails and you couldn't fix it, show the error and say what's left. List the pre-existing changes you left unstaged, if any.
