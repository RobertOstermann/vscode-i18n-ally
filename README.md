<p align="center">
  <img src="https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/full-logo-new.png?raw=true" alt="logo" width="450"/>
</p>

> **⚠️ This is a fork of lokalise/i18n-ally.**

- Extends the original extension with additional controls over which problems are displayed in the editor, giving you finer-grained configuration to suppress or highlight specific i18n diagnostics based on your project's needs.
- Adds support for the `withPrefix` pattern, which allows you to define a translation key prefix once and reuse it with suffix keys. The extension will automatically resolve the full key for annotations, hover, and diagnostics.
- Adds the `i18n-ally.ignoreMissingKeys` setting, which silently ignores any detected keys that do not exist in your locale files — useful when your regex patterns intentionally match dynamic or partially-constructed keys.
- Adds the `i18n-ally.contextMenu.disabled` setting, which prevents i18n Ally from adding any items to the editor context menu.
- Adds the `i18n-ally.usage.detectKeyLiterals` setting, which treats plain string literals that match an existing key as key usages, so keys stored in variables, props or maps are still found.
- Go to Definition and Find All References work in both directions: from code to the locale file, and from a key in a locale file to its usages in code.
- Faster usage scanning and editor feedback in large workspaces.

## ⚙️ Additional Configuration

### `i18n-ally.contextMenu.disabled`

**Type:** `boolean` | **Default:** `false`

When enabled, i18n Ally will not add any items to the editor context menu.

```json
{
  "i18n-ally.contextMenu.disabled": true
}
```

### `i18n-ally.ignoreMissingKeys`

**Type:** `boolean` | **Default:** `false`

When enabled, any translation keys detected in your code that do not exist in your locale files will be silently ignored. They will not appear in inline annotations, hover tooltips, or the problems panel.

This is useful when your `usageMatchRegex` patterns are broad and may match dynamic keys or partially-constructed strings that are not expected to resolve to a valid locale entry.

```json
{
  "i18n-ally.ignoreMissingKeys": true
}
```

### `i18n-ally.usage.detectKeyLiterals`

**Type:** `boolean` | **Default:** `true`

When enabled, quoted strings that exactly match an existing key are treated as key usages, even when they are not passed to a translation function. They get annotations and hover, count in the usage report, and work with Go to Definition and Find All References.

```ts
const bannerText: TranslationKey = autoClaimEnabled
  ? "pages.wallet.alert_auto_claim_on" // detected
  : "pages.wallet.alert_auto_claim_off"; // detected
```

Only keys that contain a `.` and already exist in your locale files are matched, so ordinary strings are not affected. Keys built dynamically (e.g. `` `pages.${name}` ``) are still not detected; use `i18n-ally.keysInUse` or `i18n-ally.usage.derivedKeyRules` for those.

```json
{
  "i18n-ally.usage.detectKeyLiterals": false
}
```

## 🧭 Navigation

- **From code:** Go to Definition (<kbd>F12</kbd> or <kbd>Cmd/Ctrl</kbd>+click) on a key opens its entry in the locale file for your display language. Find All References (<kbd>Shift</kbd>+<kbd>F12</kbd>) lists every usage across the workspace.
- **From a locale file:** Go to Definition on a key opens a peek list of its usages in code. Find All References shows the same usages, plus the key itself.
- Keys are resolved the same way as for annotations, including `withPrefix` calls, `regex.usageMatchAppend` patterns, key literals and namespaces.

The first usage lookup scans the workspace, with a status bar message while it runs. Later lookups use a cache that is updated when you save a file. To exclude folders from the scan, use `i18n-ally.usage.scanningIgnore`. If files change outside the editor (for example after switching branches), run **i18n Ally: Refresh usage report**.

## Extracting hard-coded strings

Select a text in a script or template and pick **🌍 Extract text into i18n messages** from the quick fixes (<kbd>Cmd/Ctrl</kbd>+<kbd>.</kbd>) to move it to your locale files. The **Hard-coded strings** section of the **Current file** view lists all the texts found in the open file.

| Setting | Description |
| --- | --- |
| `i18n-ally.extract.autoDetect` | Mark hard-coded strings whenever you open a supported file |
| `i18n-ally.extract.keygenStrategy`, `i18n-ally.extract.keygenStyle` | How the key is made from the text |
| `i18n-ally.extract.keyPrefix`, `i18n-ally.extract.keyMaxLength` | The prefix and the maximum length of the key |
| `i18n-ally.extract.targetPickingStrategy` | Which locale file the text goes to |
| `i18n-ally.extract.ignored`, `i18n-ally.extract.ignoredByFiles` | Texts to ignore |
| `i18n-ally.extract.parsers.html`, `i18n-ally.extract.parsers.babel` | [Options](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/src/extraction/parsers/options.ts) for finding texts |
| `i18n-ally.refactor.templates` | What replaces the text in the code |

## withPrefix

```ts
/**
 * Creates a helper that combines a translation key prefix with a suffix key,
 * returning a fully typed literal string.
 *
 * Autocomplete for `key` is limited to the valid suffixes for the provided
 * `prefix`.
 *
 * @example
 *   const prefix = withPrefix(
 *     "pages.travel.steps.preferences.sections.car_service",
 *   );
 *   const key = prefix("banner"); // "pages.travel.steps.preferences.sections.car_service.banner"
 */
export const withPrefix =
  <TPrefix extends TranslationKeyPrefix>(prefix: TPrefix) =>
  <TKey extends TranslationKeySuffix<TPrefix>>(
    key: TKey,
  ): `${TPrefix}.${TKey}` => {
    return `${prefix}.${key}` as `${TPrefix}.${TKey}`;
  };
```

<p align="center">
<a href="https://marketplace.visualstudio.com/items?itemName=RobertOstermann.i18n-ally-ostermann" target="__blank"><img src="https://img.shields.io/visual-studio-marketplace/v/RobertOstermann.i18n-ally-ostermann?color=blue&amp;label=VS%20Code%20Marketplace&logo=visual-studio-code" alt="Visual Studio Marketplace Version" /></a>
<a href="https://marketplace.visualstudio.com/items?itemName=RobertOstermann.i18n-ally-ostermann" target="__blank"><img src="https://img.shields.io/visual-studio-marketplace/d/RobertOstermann.i18n-ally-ostermann?color=4bdbe3" alt="Visual Studio Marketplace Downloads" /></a>
<a href="https://marketplace.visualstudio.com/items?itemName=RobertOstermann.i18n-ally-ostermann" target="__blank"><img src="https://img.shields.io/visual-studio-marketplace/i/RobertOstermann.i18n-ally-ostermann?color=63ba83" alt="Visual Studio Marketplace Installs" /></a>
<br/>
<a href="https://github.com/RobertOstermann/vscode-i18n-ally" target="__blank"><img src="https://img.shields.io/github/last-commit/RobertOstermann/vscode-i18n-ally?color=c977be" alt="GitHub last commit" /></a>
<a href="https://github.com/RobertOstermann/vscode-i18n-ally/issues" target="__blank"><img src="https://img.shields.io/github/issues/RobertOstermann/vscode-i18n-ally?color=a38eed" alt="GitHub issues" /></a>
<a href="https://github.com/RobertOstermann/vscode-i18n-ally" target="__blank"><img alt="GitHub stars" src="https://img.shields.io/github/stars/RobertOstermann/vscode-i18n-ally?style=social"></a>
</p>

<h3 align='center'>Inline Annotations</h3>

![](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/annotation.png?raw=true)

<h3 align='center'>Hover and Direct Actions</h3>

![](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/hover.png?raw=true)

<h3 align='center'>Manage All Translations in One Place</h3>

![](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/manage.png?raw=true)

<h3 align='center'>Extract Translations from Code</h3>

![](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/extract.png?raw=true)

<h3 align='center'>Report Missing Translations</h3>

![](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/problems.png?raw=true)

<h3 align='center'>Machine Translation</h3>

![](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/refactor_translate.png?raw=true)

<h3 align='center'>Annotations for JSON and YAML</h3>

![](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/screenshots/locale-annotation.png?raw=true)

<h3 align="center">General Features</h3>

- Supports multi-root workspaces
- Supports remote development
- Supports numerous popular frameworks
- Supports linked locale messages
- Uses i18n for the extension itself, of course. [Translation List](https://github.com/RobertOstermann/vscode-i18n-ally#-multilingual-support)


## 🌍 Multilingual Support

This extension itself supports i18n as well. It will be auto-matched to the display language you use in your VS Code editor. We currently support the following languages.

| Language | Maintainer | Contributors |
| --- | --- | --- |
| English    | @antfu          | @rubjo, @EdRands |
| Simplified Chinese (简体中文)  | @antfu           |       |
| Traditional Chinese (繁體中文)  | @antfu           |       |
| Norwegian (Norsk)  |  | @rubjo       |
| Spanish (Español) |  | @Baltimer |
| Japanese (日本語) |  | @isdh |
| Dutch (Nederlands) |  | @Niekvdm, @Excalibaard |
| Portuguese (Brazilian)  |  | @Ibcs16 |
| French (Français) |  | @Nicoxx45, @eri, @FrankSAURET |
| Swedish (Svenska) | @vladdeSV |  |
| Ukrainian (Українська) |  | @uhodav |
| Russian (Русский) |  | @uhodav |
| German (Deutsch) | @alexanderniebuhr | |
| Thai (ภาษาไทย) | @watchakorn-18k |  |
| Turkish (Türkçe) |  | @eri, @dilekerkut |
| Korean (한국어) |  | @moka-ayumu |
| Hungarian (Magyar)  | @Cs4K1Sr4C  | @Cs4K1Sr4C  |

> 👨‍💻 If you would like to help a language's translation up to date, feel free to put your name in the **Maintainers** field. I will @mention you when needed. Much appreciated.

## ❤️ Thanks

This extension was inspired by think2011/vscode-vue-i18n, it wouldn't exist without @think2011's great work.

Thanks also to everyone who contributed to the original extension, lokalise/i18n-ally.

## 📄 License

[MIT License](https://github.com/RobertOstermann/vscode-i18n-ally/blob/develop/LICENSE) © 2021-PRESENT Lokalise

MIT License © 2019-2020 Anthony Fu

MIT License © 2018-2019 think2011
