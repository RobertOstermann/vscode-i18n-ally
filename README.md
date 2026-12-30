<p align="center">
  <img src="https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/full-logo-new.png?raw=true" alt="i18n Ally" width="450">
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=RobertOstermann.i18n-ally-ostermann"><img src="https://img.shields.io/visual-studio-marketplace/v/RobertOstermann.i18n-ally-ostermann?color=blue&label=VS%20Code%20Marketplace" alt="Marketplace version"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=RobertOstermann.i18n-ally-ostermann"><img src="https://img.shields.io/visual-studio-marketplace/i/RobertOstermann.i18n-ally-ostermann?color=63ba83" alt="Marketplace installs"></a>
  <a href="https://github.com/RobertOstermann/vscode-i18n-ally/issues"><img src="https://img.shields.io/github/issues/RobertOstermann/vscode-i18n-ally?color=a38eed" alt="GitHub issues"></a>
</p>

See, edit, extract, translate and review the messages of your project without leaving VS Code. It works with [many i18n frameworks and file formats](#supported-frameworks-and-formats).

> **This is a fork of lokalise/i18n-ally.** It uses the same `i18n-ally.*` settings, so an existing setup keeps working. Disable the original extension before you use this one.

**What this fork adds**

- [Go to Definition and Find All References](#navigation) in both directions, between code and locale files.
- [Keys in plain strings](#keys-in-plain-strings) are found, not only keys passed to a translation function.
- [`withPrefix`](#withprefix) helpers, which share a key prefix, are resolved to the full key.
- Settings to [ignore missing keys](#missing-translations) and to keep the extension out of the context menu.
- Faster usage scanning and editor feedback in large workspaces.
- No telemetry.

## Get started

1. **Install** [i18n Ally Ostermann](https://marketplace.visualstudio.com/items?itemName=RobertOstermann.i18n-ally-ostermann) from the Marketplace. It needs VS Code 1.90 or newer.
2. **Open your project.** The extension detects the framework from files such as `package.json`, and looks for folders with names like `locales`, `i18n` or `messages`. If it does not find yours, run **i18n Ally: Manually configure locales path**.
3. **Check the languages** in `.vscode/settings.json`:

   ```json
   {
     "i18n-ally.localesPaths": ["src/locales"],
     "i18n-ally.sourceLanguage": "en",
     "i18n-ally.displayLanguage": "en",
     "i18n-ally.keystyle": "nested"
   }
   ```

   The source language is the one you translate from. The display language is the one you see in the code. The key style is `nested` for `{ "home": { "title": "…" } }` and `flat` for `{ "home.title": "…" }`.

The messages then appear in your code, and the i18n Ally icon in the activity bar opens the overview of the project.

## Features

### Inline annotations

Your code shows the message in place of the key. Move the cursor to the line to see the key again, or set `i18n-ally.annotationInPlace` to `false` to show both, as in this picture:

![React component with the message after each key](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/annotation.png?raw=true)

Locale files show the message of the source language next to each translation:

![German locale file with the English message after each value](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/locale-annotation.png?raw=true)

### Hover

Hover over a key to see the message in every language, with buttons to translate it, edit it in the [editor](#editor-and-reviews), or open it in the locale file.

![Hover with the message in five languages](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/hover.png?raw=true)

### Editor and reviews

Run **i18n Ally: Open Editor**, or use its button in the title of the **Tree** and **Current file** views, to edit a message in all languages side by side.

- The list shows the keys of the open file or of the whole project. Search by key or text, or show only the keys with missing messages.
- A message is saved when you leave its field. `Ctrl+Enter` (`⌘Enter` on macOS) saves and goes to the next language, `Esc` discards the change.
- Change a suggested translation before you apply it. `Ctrl+Enter` applies it, `Esc` cancels.
- `Alt+↑` and `Alt+↓` go through the keys in the list, `Ctrl+F` (`⌘F` on macOS) goes to the search.

You can leave comments, approve a translation, or request a change with a suggestion. Reviews are saved in `.vscode/i18n-ally-reviews.yml`, so you can commit them and share them with your team.

![The editor with a message in four languages and a review that suggests a change](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/editor.png?raw=true)

### Overview of the project

The i18n Ally icon in the activity bar opens these views:

- **Current file**: the keys that the open file uses, keys that were not found, and hard-coded strings.
- **Progress**: how much of each language is translated, and which messages are missing.
- **Tree**: all messages. You can edit, translate, rename and delete them here.
- **Usage Report**: which keys are in use, not in use, or missing. Press refresh to scan the workspace.

![The views with the keys of a file, the progress of five languages, and the translations of a key](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/manage.png?raw=true)

### Navigation

- **From code**: Go to Definition (<kbd>F12</kbd>, or <kbd>Cmd/Ctrl</kbd>+click) opens the key in the locale file of your display language. Find All References (<kbd>Shift</kbd>+<kbd>F12</kbd>) lists its usages in the workspace.
- **From a locale file**: Go to Definition lists the usages of the key in code. Find All References shows the same usages and the key itself.

The first lookup scans the workspace. Later lookups use a cache that is updated when you save a file. If files change outside the editor, for example after you switch branches, run **i18n Ally: Refresh usage report**. Use `i18n-ally.usage.scanningIgnore` to leave folders out of the scan.

### Machine translation

Translate one message from the hover, the quick fixes or the editor, or all missing messages of a language from the **Progress** view. `i18n-ally.translate.engines` sets the services. They are tried in order until one works.

| Engine           | Settings (`i18n-ally.translate.*`)                            |
| ---------------- | ------------------------------------------------------------- |
| `claude`         | The default. `claude.model`, `claude.path`                    |
| `vscode`         | Used when Claude does not work. `vscode.model` is optional    |
| `google`         | Used when no AI works. `google.apiKey` is optional            |
| `google-cn`      | None                                                          |
| `deepl`          | `deepl.apiKey`, and `deepl.useFreeApiEntry` for the free plan |
| `libretranslate` | `libre.apiRoot`, by default `http://localhost:5000`           |
| `openai`         | `openai.apiKey`, `openai.apiRoot`, `openai.apiModel`          |
| `baidu`          | `baidu.appid`, `baidu.apiSecret`                              |

`claude` uses AI through the Claude Code CLI. It has to be installed and logged in, and translations count toward the usage of your account.

`vscode` uses the language models in VS Code, for example of GitHub Copilot. VS Code asks once if the extension may use them. It picks a small model, set `vscode.model` to use another one.

`openai` works with OpenAI, and with every service that has the same API. Set the address, the model, and a key if the service needs one:

```jsonc
{
  "i18n-ally.translate.engines": ["openai"],
  // Ollama. Others are https://openrouter.ai/api/v1
  // and https://generativelanguage.googleapis.com/v1beta/openai (Gemini)
  "i18n-ally.translate.openai.apiRoot": "http://localhost:11434",
  "i18n-ally.translate.openai.apiModel": "the name of your model",
}
```

The AI engines translate up to 50 messages with one request. A translation that loses a placeholder like `{name}` is not used, the next engine translates that message.

Tell the AI engines about your tone and terms with `i18n-ally.translate.instructions`:

```json
{
  "i18n-ally.translate.instructions": "Use informal German. Never translate the product name Acme."
}
```

Put API keys in your user settings, not in the settings of the project, so that you do not commit them. If a project changes `openai.apiRoot`, your own key is not sent there, unless you set the same address in your user settings. To check translations before they are written to the locale files, turn on `i18n-ally.translate.saveAsCandidates`.

### Missing translations

Keys without a translation in your display language are listed in the Problems panel, with quick fixes to translate or edit them.

![Problems panel with a key that does not exist](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/problems.png?raw=true)

If your code has strings that look like keys but are not, set `i18n-ally.ignoreMissingKeys` to `true`. Keys that do not exist in your locale files then get no annotation, hover or problem. To turn off all problems, use `i18n-ally.problems.disabled`.

### Extracting hard-coded strings

Select a text in a script or template and pick **🌍 Extract text into i18n messages** from the quick fixes (<kbd>Cmd/Ctrl</kbd>+<kbd>.</kbd>) to move it to your locale files. The **Hard-coded strings** section of the **Current file** view lists all the texts found in the open file. **Detect hard-coded strings in current file** marks them in the code and opens the list.

**Extract all hard-coded strings** extracts every text of the open file at once, or of the files and folders that you select in the explorer. It lists what it found first, so that you can deselect strings that users never see. Then it changes and saves the files.

![List of four hard-coded strings, all selected](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/extract.png?raw=true)

| Setting (`i18n-ally.*`)                         | Description                                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `extract.autoDetect`                            | Mark hard-coded strings whenever you open a supported file                                                                      |
| `extract.keygenStrategy`                        | How the key is made: `slug` (from the text), `random`, `empty` or `source` (the text itself)                                    |
| `extract.keygenStyle`                           | The case of the key, such as `camelCase` or `snake_case`                                                                        |
| `extract.keyPrefix`, `extract.keyMaxLength`     | The prefix and the maximum length of the key. The prefix can contain `{fileName}` and `{fileNameWithoutExt}`                    |
| `extract.targetPickingStrategy`                 | Which locale file the text goes to when there are several                                                                       |
| `extract.ignored`, `extract.ignoredByFiles`     | Texts to ignore                                                                                                                 |
| `extract.parsers.html`, `extract.parsers.babel` | [Options](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/src/extraction/parsers/options.ts) for finding texts |
| `refactor.templates`                            | What replaces the text in the code, for example `t('{key}')`                                                                    |

### Keys in plain strings

A quoted string that matches an existing key counts as a usage of the key, even when it is not passed to a translation function:

```ts
const text = enabled
  ? "pages.wallet.alert_on" // detected
  : "pages.wallet.alert_off"; // detected
```

Only keys that contain a `.` and exist in your locale files are matched, so other strings are not affected. Set `i18n-ally.usage.detectKeyLiterals` to `false` to turn this off.

Keys that are built at runtime, such as `` `pages.${name}` ``, cannot be detected. List them in `i18n-ally.keysInUse` so that the usage report does not call them unused.

### withPrefix

If many keys share a prefix, you can set it once. The extension finds variables that are assigned from a function named `withPrefix`, and resolves the full key wherever you call them:

```ts
const t = withPrefix("pages.travel.preferences");

t("banner"); // pages.travel.preferences.banner
```

The function is not part of the extension, so add it to your project:

```ts
export const withPrefix = (prefix: string) => (key: string) =>
  `${prefix}.${key}`;
```

<details>
<summary>A typed version, with autocomplete for the keys</summary>

`TranslationKey` is the union of your keys, which your i18n library or a small type can provide.

```ts
type TranslationKeySuffix<TPrefix extends string> =
  TranslationKey extends infer TKey
    ? TKey extends `${TPrefix}.${infer TSuffix}`
      ? TSuffix
      : never
    : never;

export const withPrefix =
  <TPrefix extends string>(prefix: TPrefix) =>
  <TKey extends TranslationKeySuffix<TPrefix>>(key: TKey) =>
    `${prefix}.${key}` as `${TPrefix}.${TKey}`;
```

</details>

## Supported frameworks and formats

The framework is detected from the dependencies of your project. To choose it yourself, use `i18n-ally.enabledFrameworks`.

| Area       | Frameworks                                                                       |
| ---------- | -------------------------------------------------------------------------------- |
| Vue        | vue-i18n and similar, `<i18n>` blocks in single file components, fluent-vue      |
| React      | react-intl, react-i18next, next-intl, next-international, next-translate, Lingui |
| Angular    | ngx-translate, Transloco                                                         |
| JavaScript | i18next, i18next for Shopify, Svelte, Ember, Polyglot, Globalize, i18n Tag       |
| PHP        | Laravel, Gettext, Joomla                                                         |
| Other      | Flutter, Ruby on Rails, Jekyll, SAP UI5, Chrome extensions, VS Code extensions   |

| Format                                          | Support        |
| ----------------------------------------------- | -------------- |
| JSON, YAML, JSON5, INI, Java properties, Fluent | Read and write |
| PO, PHP, JavaScript, TypeScript                 | Read only      |

JSON, YAML and JSON5 are on by default, and some frameworks choose their own format. For other formats, list them in `i18n-ally.enabledParsers`, for example `["json", "ts"]`. JavaScript and TypeScript locale files are run to read them.

The [examples](https://github.com/RobertOstermann/vscode-i18n-ally/tree/develop/examples) folder has a small project for most frameworks.

### Custom frameworks

If your framework is not in the list, or you have your own translation function, describe it in `.vscode/i18n-ally-custom-framework.yml`:

```yaml
# Where to look for keys
languageIds:
  - typescript
  - typescriptreact

# How keys are used. {key} stands for the key
usageMatchRegex:
  - "[^\\w\\d]translate\\(['\"`]({key})['\"`]"

# What an extracted text is replaced with. $1 stands for the key
refactorTemplates:
  - translate("$1")

# Set to true to turn off all other frameworks
monopoly: false
```

To only add a pattern to a supported framework, use `i18n-ally.regex.usageMatchAppend`.

### File layouts

By default, a locale is a file (`locales/en.json`) or a folder (`locales/en/…`). For anything else, describe the path below the locales folder with `i18n-ally.pathMatcher`:

```json
{
  "i18n-ally.namespace": true,
  "i18n-ally.pathMatcher": "{namespaces}/{locale}.json"
}
```

You can use `{locale}`, `{namespace}` (one folder or file name), `{namespaces}` (several folders) and `{ext}` (any enabled format). With `i18n-ally.namespace`, the namespace becomes the first part of the key.

## Commands

Open the Command Palette (<kbd>Cmd/Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>) and type "i18n Ally". These are the main ones:

| Command                                                           | What it does                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------- |
| **Open Editor**                                                   | Edit and review messages in all languages               |
| **Create a new key**                                              | Enter a key, and write its message in the editor        |
| **Insert key**                                                    | Pick a key and insert it at the cursor                  |
| **Go to next usage**, **Go to previous usage**                    | Jump between the keys of the open file                  |
| **Change display language**, **Change source language**           | Pick the languages                                      |
| **Auto-detect locales path**, **Manually configure locales path** | Set the folders with your locale files                  |
| **Refresh usage report**                                          | Scan the workspace for keys again                       |
| **Fulfill keys with empty strings**                               | Add missing keys to all locale files, with empty values |
| **Detect hard-coded strings in current file**                     | Mark and list the texts that are not in locale files    |
| **Extract all hard-coded strings**                                | Extract every text found in the open file               |

## Settings

The most useful settings. The settings of each feature are described with it above, and all of them are in the settings of VS Code under "i18n Ally".

| Setting (`i18n-ally.*`) | Default          | Description                                                                 |
| ----------------------- | ---------------- | --------------------------------------------------------------------------- |
| `localesPaths`          | Detected         | Folders with locale files, relative to the project. Globs are allowed       |
| `sourceLanguage`        | Display language | The language to translate from                                              |
| `displayLanguage`       | `en`             | The language to show in code                                                |
| `ignoredLocales`        | None             | Languages to hide                                                           |
| `ignoreFiles`           | None             | Globs of locale files to skip                                               |
| `keystyle`              | Detected         | `nested` or `flat` keys                                                     |
| `sortKeys`              | `false`          | Sort the keys when a locale file is saved                                   |
| `indent`, `tabStyle`    | 2, `space`       | Indentation of locale files                                                 |
| `keepFulfilled`         | `false`          | Always add missing keys to all locale files, with empty values              |
| `readonly`              | `false`          | Never write to locale files                                                 |
| `annotations`           | `true`           | Show messages in the code                                                   |
| `annotationMaxLength`   | 40               | Cut longer messages                                                         |
| `showFlags`             | `true`           | Show flags next to languages. `localeCountryMap` changes which flag is used |
| `editor.preferEditor`   | `false`          | Open the editor for a key that you select in the views                      |
| `review.enabled`        | `true`           | Comments and reviews                                                        |
| `contextMenu.disabled`  | `false`          | Add nothing to the context menu of the editor                               |
| `disabled`              | `false`          | Turn the extension off for the project                                      |

## Troubleshooting

- **Nothing happens in my project.** Look at the output of **i18n Ally** (View > Output). It lists the frameworks, formats and folders in use. If a framework is missing, add it to `i18n-ally.enabledFrameworks`. If no locale files are loaded, check `i18n-ally.localesPaths`.
- **Keys are shown as missing although they exist.** Check `i18n-ally.keystyle`, and `i18n-ally.pathMatcher` if you use namespaces.
- **Everything appears twice.** The original i18n Ally is enabled too. Disable one of them.

Is something else wrong, or do you have an idea? [Open an issue](https://github.com/RobertOstermann/vscode-i18n-ally/issues).

## Privacy

The extension collects no data. It uses the network for two things only:

- When you translate a message, its text is sent to the translation services in `i18n-ally.translate.engines`: by default to Claude with its key, if the Claude Code CLI is installed, or else to a language model in VS Code, or else to Google Translate. A message that one of them can not translate goes to the next one.
- Pictures of reviewers come from Gravatar, which receives a hash of their email address. Set `i18n-ally.review.enabled` to `false` to turn off reviews.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/CONTRIBUTING.md) to build and test the extension, and the [changelog](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/CHANGELOG.md) for what is new.

The extension follows the display language of VS Code. To improve a translation, edit its file in [locales](https://github.com/RobertOstermann/vscode-i18n-ally/tree/develop/locales). Thanks to everyone who translated it:

| Language                        | Translators                   |
| ------------------------------- | ----------------------------- |
| Chinese, Simplified (简体中文)  | @antfu                        |
| Chinese, Traditional (繁體中文) | @antfu                        |
| Dutch (Nederlands)              | @Niekvdm, @Excalibaard        |
| English                         | @antfu, @rubjo, @EdRands      |
| French (Français)               | @Nicoxx45, @eri, @FrankSAURET |
| German (Deutsch)                | @alexanderniebuhr             |
| Hungarian (Magyar)              | @Cs4K1Sr4C                    |
| Japanese (日本語)               | @isdh                         |
| Korean (한국어)                 | @moka-ayumu                   |
| Norwegian (Norsk)               | @rubjo                        |
| Portuguese, Brazil (Português)  | @Ibcs16                       |
| Russian (Русский)               | @uhodav                       |
| Spanish (Español)               | @Baltimer                     |
| Swedish (Svenska)               | @vladdeSV                     |
| Thai (ภาษาไทย)                  | @watchakorn-18k               |
| Turkish (Türkçe)                | @eri, @dilekerkut             |
| Ukrainian (Українська)          | @uhodav                       |

## Credits

This is a fork of lokalise/i18n-ally, created by Anthony Fu and maintained by Lokalise and many contributors. That extension was inspired by think2011/vscode-vue-i18n.

## License

[MIT](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/LICENSE)

- © 2021-PRESENT Lokalise
- © 2019-2020 Anthony Fu
- © 2018-2019 think2011
