import { execFileSync } from "child_process";
import { castArray, trimEnd, uniq } from "lodash";
import path from "path";
import type {
  ConfigurationScope,
  ExtensionContext,
  WorkspaceFolder,
} from "vscode";
import { commands, extensions, workspace } from "vscode";

import type {
  ExtractionBabelOptions,
  ExtractionHTMLOptions,
} from "@/extraction/parsers/options";
import { i18n } from "@/i18n";
import {
  DEFAULT_LOCALE_COUNTRY_MAP,
  EXT_ID,
  EXT_LEGACY_NAMESPACE,
  EXT_NAMESPACE,
  KEY_REG_ALL,
  KEY_REG_DEFAULT,
} from "@/meta";
import { getTagSystem } from "@/tagSystems";
import type { CaseStyles } from "@/utils/changeCase";
import { resolveRefactorTemplate } from "@/utils/resolveRefactorTemplate";

import type { DirStructureAuto, KeyStyle, SortCompare } from "./types";
import { TargetPickingStrategy } from "./types";

export class Config {
  static readonly reloadConfigs = [
    "disabled",
    "localesPaths",
    "pathMatcher",
    "includeSubfolders",
    "enabledFrameworks",
    "enabledParsers",
    "dirStructure",
    "encoding",
    "namespace",
    "defaultNamespace",
    "disablePathParsing",
    "readonly",
    "languageTagSystem",
    "ignoreFiles",
    "parserOptions",
    "parsers.extendFileExtensions",
  ];

  static readonly refreshConfigs = [
    "sourceLanguage",
    "ignoredLocales",
    "displayLanguage",
    "regex.key",
    "regex.usageMatch",
    "regex.usageMatchAppend",
    "usage.detectKeyLiterals",
  ];

  static readonly usageRescanConfigs = [
    "regex.key",
    "regex.usageMatch",
    "regex.usageMatchAppend",
    "usage.detectKeyLiterals",
    "usage.scanningIgnore",
  ];

  static readonly usageRefreshConfigs = [
    "keysInUse",
    "derivedKeyRules",
    "usage.derivedKeyRules",
  ];

  static ctx: ExtensionContext;

  static get root() {
    return workspace.rootPath!;
  }

  static get problemsDisabled() {
    return Config.getConfig<boolean>("problems.disabled") ?? false;
  }

  static get disabled() {
    return Config.getConfig<boolean>("disabled") ?? false;
  }

  static get autoDetection() {
    return Config.getConfig<boolean>("autoDetection") ?? true;
  }

  // languages
  static get displayLanguage(): string {
    return this.normalizeLocale(
      Config.getConfig<string>("displayLanguage") || "",
    );
  }

  static set displayLanguage(value) {
    this.setConfig("displayLanguage", value, true);
  }

  static get sourceLanguage(): string {
    return (
      this.normalizeLocale(
        this.getConfig<string>("sourceLanguage") || "",
        "",
      ) ||
      this.displayLanguage ||
      "en"
    );
  }

  static set sourceLanguage(value) {
    this.setConfig("sourceLanguage", this.normalizeLocale(value));
  }

  static get tagSystem() {
    return getTagSystem(this.getConfig<string>("languageTagSystem"));
  }

  static normalizeLocale(locale: string, fallback?: string, strict?: boolean) {
    return this.tagSystem.normalize(locale, fallback, strict);
  }

  static getBCP47(locale: string) {
    return this.tagSystem.toBCP47(this.tagSystem.normalize(locale));
  }

  static get ignoredLocales(): string[] {
    const ignored = this.getConfig("ignoredLocales");
    if (!ignored) return [];
    if (typeof ignored === "string") return [ignored];
    if (Array.isArray(ignored)) return ignored;
    return [];
  }

  static set ignoredLocales(value) {
    this.setConfig("ignoredLocales", value, true);
  }

  static get _keyStyle(): KeyStyle {
    const style = this.getConfig<KeyStyle>("keystyle") || "auto";
    if (style === "auto" && this.disablePathParsing) return "flat";
    return style;
  }

  static set _keyStyle(value: KeyStyle) {
    this.setConfig("keystyle", value, false);
  }

  static get annotations(): boolean {
    return this.getConfig<boolean>("annotations") ?? true;
  }

  static set annotations(value: boolean) {
    this.setConfig("annotations", value, true);
  }

  static get annotationMaxLength(): number {
    return this.getConfig<number>("annotationMaxLength") || 40;
  }

  static set annotationMaxLength(value: number) {
    this.setConfig("annotationMaxLength", value, true);
  }

  static get annotationDelimiter(): string {
    return this.getConfig<string>("annotationDelimiter") || "";
  }

  static get annotationInPlace(): boolean {
    return this.getConfig<boolean>("annotationInPlace") ?? true;
  }

  static get namespace(): boolean | undefined {
    return this.getConfig<boolean>("namespace");
  }

  static get defaultNamespace(): string | undefined {
    return this.getConfig<string>("defaultNamespace");
  }

  static get enabledFrameworks(): string[] | undefined {
    const ids = this.getConfig<string | string[]>("enabledFrameworks");
    return ids?.length ? castArray(ids) : undefined;
  }

  static get enabledParsers(): string[] | undefined {
    const ids = this.getConfig<string | string[]>("enabledParsers");
    return ids?.length ? castArray(ids) : undefined;
  }

  static get _dirStructure(): DirStructureAuto {
    return (this.getConfig("dirStructure") as DirStructureAuto) || "auto";
  }

  static set _dirStructure(value: DirStructureAuto) {
    this.setConfig("dirStructure", value, true);
  }

  static get sortKeys(): boolean {
    return this.getConfig<boolean>("sortKeys") || false;
  }

  static get sortCompare(): SortCompare {
    return this.getConfig<SortCompare>("sortCompare") || "binary";
  }

  static get sortLocale(): string | undefined {
    return this.getConfig<string>("sortLocale");
  }

  static get readonly(): boolean {
    return this.getConfig<boolean>("readonly") || false;
  }

  static get includeSubfolders(): boolean {
    return this.getConfig<boolean>("includeSubfolders") || false;
  }

  static get fullReloadOnChanged(): boolean {
    return this.getConfig<boolean>("fullReloadOnChanged") || false;
  }

  static get preferredDelimiter(): string {
    return this.getConfig<string>("preferredDelimiter") || "-";
  }

  static get _pathMatcher(): string | undefined {
    return this.getConfig("pathMatcher");
  }

  static get regexKey(): string {
    return (
      this.getConfig("regex.key") ||
      this.getConfig("keyMatchRegex") || // back compatible, deprecated.
      (Config.disablePathParsing ? KEY_REG_ALL : KEY_REG_DEFAULT)
    );
  }

  static get _regexUsageMatch(): string[] | undefined {
    const config = this.getConfig<string[]>("regex.usageMatch");
    if (config?.length) return config;
  }

  static get _regexUsageMatchAppend(): string[] {
    return this.getConfig<string[]>("regex.usageMatchAppend") || [];
  }

  static get keepFulfilled(): boolean {
    return this.getConfig<boolean>("keepFulfilled") || false;
  }

  static get translateFallbackToKey(): boolean {
    return this.getConfig<boolean>("translate.fallbackToKey") || false;
  }

  static get translateSaveAsCandidates(): boolean {
    return this.getConfig<boolean>("translate.saveAsCandidates") || false;
  }

  static get frameworksRubyRailsScopeRoot(): string {
    return this.getConfig<string>("frameworks.ruby-rails.scopeRoot") || "";
  }

  static get parsersTypescriptTsNodePath(): string {
    const config = this.getConfig<string>("parsers.typescript.tsNodePath")!;
    if (config === "ts-node") return config;

    return `node "${path.resolve(this.extensionPath, config)}"`;
  }

  static get parsersTypescriptCompilerOption(): any {
    return this.getConfig<any>("parsers.typescript.compilerOptions") || {};
  }

  static get parsersExtendFileExtensions(): any {
    return this.getConfig<any>("parsers.extendFileExtensions") || {};
  }

  static toggleLocaleVisibility(locale: string, visible?: boolean) {
    const ignored = this.ignoredLocales;
    const shouldShow = visible ?? ignored.includes(locale);
    this.ignoredLocales = shouldShow
      ? ignored.filter((i) => i !== locale)
      : uniq([...ignored, locale]);
  }

  // locales
  static get _localesPaths(): string[] | undefined {
    return this.getLocalesPaths();
  }

  static set _localesPaths(paths: string[] | undefined) {
    this.setConfig("localesPaths", paths);
  }

  static getLocalesPaths(scope?: WorkspaceFolder): string[] | undefined {
    const paths = this.getConfig<string | string[]>("localesPaths", scope);
    if (!paths) return;

    const localesPaths = typeof paths === "string" ? paths.split(",") : paths;
    return localesPaths.map((i) => trimEnd(i, "/\\").replace(/\\/g, "/"));
  }

  static updateLocalesPaths(paths: string[]) {
    this._localesPaths = uniq((this._localesPaths || []).concat(paths));
  }

  static get themeAnnotation(): string {
    return this.getConfig<string>("theme.annotation")!;
  }

  static get themeAnnotationMissing(): string {
    return this.getConfig<string>("theme.annotationMissing")!;
  }

  static get themeAnnotationBorder(): string {
    return this.getConfig<string>("theme.annotationBorder")!;
  }

  static get themeAnnotationMissingBorder(): string {
    return this.getConfig<string>("theme.annotationMissingBorder")!;
  }

  static get extension() {
    return extensions.getExtension(EXT_ID);
  }

  static get extensionPath() {
    return this.ctx.extensionPath;
  }

  static get encoding() {
    return this.getConfig<string>("encoding") || "utf-8";
  }

  static get indent() {
    return this.getConfig<number>("indent") ?? 2;
  }

  static get tabStyle() {
    return this.getConfig<string>("tabStyle") === "tab" ? "\t" : " ";
  }

  static get translatePromptSource() {
    return this.getConfig<boolean>("translate.promptSource") ?? false;
  }

  static get translateParallels() {
    return this.getConfig<number>("translate.parallels") || 5;
  }

  static get translateEngines() {
    return (
      this.getConfig<string[]>("translate.engines") || [
        "claude",
        "vscode",
        "google",
      ]
    );
  }

  static get refactorTemplates() {
    return resolveRefactorTemplate(
      this.getConfig<string[]>("refactor.templates") || [],
    );
  }

  static get disablePathParsing() {
    return this.getConfig<boolean>("disablePathParsing") ?? false;
  }

  static get ignoreFiles() {
    return this.getConfig<string[]>("ignoreFiles") ?? [];
  }

  static get keysInUse() {
    return this.getConfig<string[]>("keysInUse") || [];
  }

  static set keysInUse(value) {
    this.setConfig("keysInUse", value);
  }

  static get usageDerivedKeyRules() {
    return (
      this.getConfig<string[]>("usage.derivedKeyRules") ??
      this.getConfig<string[]>("derivedKeyRules") ?? // back compatible, deprecated.
      undefined
    );
  }

  static get usageDetectKeyLiterals(): boolean {
    return this.getConfig<boolean>("usage.detectKeyLiterals") ?? true;
  }

  static get usageScanningIgnore() {
    return this.getConfig<string[]>("usage.scanningIgnore") || [];
  }

  static get preferEditor() {
    return this.getConfig<boolean>("editor.preferEditor") || false;
  }

  static get reviewEnabled() {
    return this.getConfig<boolean>("review.enabled") ?? true;
  }

  static get reviewGutters() {
    return this.getConfig<boolean>("review.gutters") ?? true;
  }

  private static _gitConfig: Record<string, string> = {};

  /** The value of a git setting in the workspace, empty when it is not set. */
  private static getGitConfig(name: string) {
    // reading it starts a process, so it only happens once
    return (this._gitConfig[name] ??= (() => {
      try {
        return execFileSync("git", ["config", name], {
          cwd: this.root,
          encoding: "utf-8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
      } catch {
        return "";
      }
    })());
  }

  static get reviewUserName() {
    return (
      this.getConfig<string>("review.user.name") ||
      this.getGitConfig("user.name") ||
      i18n.t("review.unknown_user")
    );
  }

  static get reviewUserEmail() {
    return (
      this.getConfig<string>("review.user.email") ||
      this.getGitConfig("user.email")
    );
  }

  static get reviewUser() {
    return {
      name: Config.reviewUserName,
      email: Config.reviewUserEmail,
    };
  }

  static get reviewRemoveCommentOnResolved() {
    return this.getConfig<boolean>("review.removeCommentOnResolved") ?? false;
  }

  static get translateOverrideExisting() {
    return this.getConfig<boolean>("translate.overrideExisting") ?? false;
  }

  static get keygenStrategy() {
    return this.getConfig<string>("extract.keygenStrategy") ?? "slug";
  }

  static get keygenStyle(): CaseStyles {
    return this.getConfig<CaseStyles>("extract.keygenStyle") ?? "default";
  }

  static get keyPrefix() {
    return this.getConfig<string>("extract.keyPrefix") ?? "";
  }

  static get extractKeyMaxLength() {
    return this.getConfig<number>("extract.keyMaxLength") ?? Infinity;
  }

  static get extractAutoDetect() {
    return this.getConfig<boolean>("extract.autoDetect") ?? false;
  }

  static set extractAutoDetect(v: boolean) {
    this.setConfig("extract.autoDetect", v, false);
    commands.executeCommand("setContext", "i18n-ally.extract.autoDetect", v);
  }

  static get extractParserHTMLOptions() {
    return this.getConfig<ExtractionHTMLOptions>("extract.parsers.html") ?? {};
  }

  static get extractParserBabelOptions() {
    return (
      this.getConfig<ExtractionBabelOptions>("extract.parsers.babel") ?? {}
    );
  }

  static get extractIgnored() {
    return this.getConfig<string[]>("extract.ignored") ?? [];
  }

  static set extractIgnored(v) {
    this.setConfig("extract.ignored", v);
  }

  static get extractIgnoredByFiles() {
    return (
      this.getConfig<Record<string, string[]>>("extract.ignoredByFiles") ?? {}
    );
  }

  static set extractIgnoredByFiles(v) {
    this.setConfig("extract.ignoredByFiles", v);
  }

  static get showFlags() {
    return this.getConfig<boolean>("showFlags") ?? true;
  }

  static get parserOptions() {
    return this.getConfig<any>("parserOptions") ?? {};
  }

  static get localeCountryMap(): Record<string, string> {
    return {
      ...DEFAULT_LOCALE_COUNTRY_MAP,
      ...this.getConfig<Record<string, string>>("localeCountryMap"),
    };
  }

  static get targetPickingStrategy(): TargetPickingStrategy {
    return (
      this.getConfig<TargetPickingStrategy | undefined>(
        "extract.targetPickingStrategy",
      ) ?? TargetPickingStrategy.None
    );
  }

  // config
  private static getConfig<T = any>(
    key: string,
    scope?: ConfigurationScope | undefined,
  ): T | undefined {
    let config = workspace.getConfiguration(EXT_NAMESPACE, scope).get<T>(key);

    // compatible to vue-i18n-ally
    if (config === undefined) {
      config = workspace.getConfiguration(EXT_LEGACY_NAMESPACE).get<T>(key);
    }

    return config;
  }

  private static async setConfig(key: string, value: any, isGlobal = false) {
    // transfer legacy config
    if (workspace.getConfiguration(EXT_LEGACY_NAMESPACE).get<any>(key)) {
      await workspace
        .getConfiguration(EXT_LEGACY_NAMESPACE)
        .update(key, undefined, isGlobal);
    }

    // update value
    return await workspace
      .getConfiguration(EXT_NAMESPACE)
      .update(key, value, isGlobal);
  }

  static get baiduApiSecret() {
    return this.getConfig<string | null | undefined>(
      "translate.baidu.apiSecret",
    );
  }

  static get baiduAppid() {
    return this.getConfig<string | null | undefined>("translate.baidu.appid");
  }

  static get googleApiKey() {
    return this.getConfig<string | null | undefined>("translate.google.apiKey");
  }

  static get deeplApiKey() {
    return this.getConfig<string | null | undefined>("translate.deepl.apiKey");
  }

  static get deeplUseFreeApiEntry() {
    return this.getConfig<boolean>("translate.deepl.useFreeApiEntry");
  }

  static get deeplLog(): boolean {
    return !!this.getConfig("translate.deepl.enableLog");
  }

  static get libreTranslateApiRoot() {
    return this.getConfig<string | null | undefined>("translate.libre.apiRoot");
  }

  static get claudePath() {
    return this.getConfig<string>("translate.claude.path") || "claude";
  }

  /** What the user wants from AI translations, like the tone and terms. */
  static get translateInstructions() {
    return this.getConfig<string>("translate.instructions")?.trim() || "";
  }

  static get claudeModel() {
    return this.getConfig<string>("translate.claude.model") || "sonnet";
  }

  static get vscodeModel() {
    return this.getConfig<string>("translate.vscode.model") || "";
  }

  static get openaiApiKey() {
    return this.getConfig<string | null | undefined>("translate.openai.apiKey");
  }

  static get openaiApiRoot() {
    return this.getConfig<string | null | undefined>(
      "translate.openai.apiRoot",
    );
  }

  /**
   * Whether a project changed the address, but the key is the one of the user.
   * The key must not go there: the user may not know about the address.
   */
  static get isOpenaiKeyForeign() {
    const config = workspace.getConfiguration(EXT_NAMESPACE);
    const root = config.inspect<string | null>("translate.openai.apiRoot");
    const key = config.inspect<string | null>("translate.openai.apiKey");
    return (
      !!this.openaiApiKey &&
      this.openaiApiKey === key?.globalValue &&
      this.openaiApiRoot !== (root?.globalValue ?? root?.defaultValue)
    );
  }

  static get openaiApiModel() {
    return this.getConfig<string>("translate.openai.apiModel") || "gpt-6-luna";
  }

  static get ignoreMissingKeys(): boolean {
    return this.getConfig<boolean>("ignoreMissingKeys") ?? false;
  }

  static get contextMenuDisabled() {
    return this.getConfig<boolean>("contextMenu.disabled") ?? false;
  }

  static set contextMenuDisabled(v: boolean) {
    this.setConfig("contextMenu.disabled", v, false);
    commands.executeCommand("setContext", "i18n-ally.contextMenu.disabled", v);
  }
}
