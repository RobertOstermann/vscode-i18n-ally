import fg from "fast-glob";
import fs from "fs";
import { get, set, throttle, uniq } from "lodash";
import path from "path";
import { findBestMatch } from "string-similarity";
import type { Uri } from "vscode";
import { RelativePattern, window, workspace, WorkspaceEdit } from "vscode";

import { Analyst } from "@/core/analyst";
import { Config } from "@/core/config";
import { AllyError, ErrorType } from "@/core/errors";
import { Global } from "@/core/global";
import { LocaleTree } from "@/core/nodes";
import { getRenamedText } from "@/core/renamedText";
import type { DirStructure, ParsedFile, PendingWrite } from "@/core/types";
import { TargetPickingStrategy } from "@/core/types";
import { i18n } from "@/i18n";
import { FILEWATCHER_TIMEOUT } from "@/meta";
import { getCache, setCache } from "@/utils/cache";
import { unflatten } from "@/utils/flat";
import { Log } from "@/utils/log";
import { NodeHelper } from "@/utils/nodeHelper";
import { replaceLocale } from "@/utils/pathMatcher";
import { applyPendingToObject, getLocaleCompare } from "@/utils/utils";

import { Loader } from "./loader";

const THROTTLE_DELAY = 1500;
const LOAD_CONCURRENCY = 16;

type FileChangeType = "create" | "change" | "delete";

export class LocaleLoader extends Loader {
  private _files: Record<string, ParsedFile> = {};
  private _pathMatchers: { regex: RegExp; matcher: string }[] = [];
  private _dirStructure: DirStructure = "file";
  private _localeDirs: string[] = [];

  constructor(public readonly rootpath: string) {
    super(`[LOCALE]${rootpath}`);
  }

  async init() {
    if (await this.findLocaleDirs()) {
      Log.info(`🚀 Initializing loader "${this.rootpath}"`);
      this._dirStructure = await this.guessDirStructure();
      Log.info(`📂 Directory structure: ${this._dirStructure}`);

      if (Config._pathMatcher)
        Log.info(`🗃 Custom Path Matcher: ${Config._pathMatcher}`);

      this._pathMatchers = Global.getPathMatchers(this._dirStructure);
      Log.info(
        `🗃 Path Matcher Regex: ${this._pathMatchers.map((i) => i.regex)}`,
      );
      await this.loadAll();
    }
    this.update();
    Log.divider();
  }

  get localesPaths() {
    return Global.localesPaths;
  }

  get files() {
    return Object.values(this._files);
  }

  get locales() {
    // sort by source, display and others by alpha
    const source = Config.sourceLanguage;
    const display = Config.displayLanguage;
    const allLocales = uniq(this.files.map((f) => f.locale)).sort();

    const locales = allLocales.filter((i) => i !== source && i !== display);

    if (allLocales.includes(display)) locales.unshift(display);

    if (display !== source && allLocales.includes(source))
      locales.unshift(source);

    return locales;
  }

  // #region throttled functions
  private throttledFullReload = throttle(
    async () => {
      Log.info("🔄 Performing a full reload", 2);
      await this.loadAll(false);
      this.update();
    },
    THROTTLE_DELAY,
    { leading: true },
  );

  private throttledUpdate = throttle(
    () => {
      this.update();
    },
    THROTTLE_DELAY,
    { leading: true },
  );

  private throttledLoadFileWaitingList: [string, string][] = [];

  private throttledLoadFileExecutor = throttle(
    async () => {
      const list = this.throttledLoadFileWaitingList;
      this.throttledLoadFileWaitingList = [];
      if (list.length) {
        let changed = false;
        for (const [d, r] of list)
          changed = (await this.loadFile(d, r)) || changed;

        if (changed) this.update();
      }
    },
    THROTTLE_DELAY,
    { leading: true },
  );

  private throttledLoadFile = (d: string, r: string) => {
    if (!this.throttledLoadFileWaitingList.find(([a, b]) => a === d && b === r))
      this.throttledLoadFileWaitingList.push([d, r]);
    this.throttledLoadFileExecutor();
  };
  // #endregion

  private getFilepathsOfLocale(locale: string) {
    // TODO: maybe shadow options
    return this.files.filter((f) => f.locale === locale).map((f) => f.filepath);
  }

  async guessDirStructure(): Promise<DirStructure> {
    const POSITIVE_RATE = 0.6;

    const config = Global.dirStructure;
    if (config !== "auto") return config;

    const dir = this._localeDirs[0];

    const dirnames = await fg("*", {
      onlyDirectories: true,
      cwd: dir,
      deep: 1,
      ignore: Config.ignoreFiles,
    });

    const total = dirnames.length;
    if (total === 0) return "file";

    const positive = dirnames.filter((d) => Config.tagSystem.lookup(d)).length;

    // if there are some dirs are named as locale code, guess it's dir mode
    return positive / total >= POSITIVE_RATE ? "dir" : "file";
  }

  async prepareWrite(pending: PendingWrite, picked: Map<string, string>) {
    const filepath =
      pending.filepath || (await this.requestMissingFilepath(pending, picked));
    if (!filepath) return undefined;

    const ext = path.extname(filepath);
    const parser = Global.getMatchedParser(ext);
    if (!parser)
      throw new AllyError(ErrorType.unsupported_file_type, undefined, ext);
    if (parser.readonly || Config.readonly)
      throw new AllyError(ErrorType.write_in_readonly_mode);
    return { ...pending, filepath };
  }

  async requestMissingFilepath(
    pending: PendingWrite,
    picked = new Map<string, string>(),
  ) {
    const { locale, keypath } = pending;

    // try to match namespaces
    if (Config.namespace) {
      const namespace =
        pending.namespace || this.getNodeByKey(keypath)?.meta?.namespace;

      const filesSameLocale = this.files.find(
        (f) => f.namespace === namespace && f.locale === locale,
      );

      if (filesSameLocale) return filesSameLocale.filepath;

      const fileSource = this.files.find(
        (f) => f.namespace === namespace && f.locale === Config.sourceLanguage,
      );
      if (fileSource?.matcher) {
        const relative = path.relative(fileSource.dirpath, fileSource.filepath);
        const newFilepath = replaceLocale(
          relative,
          fileSource.matcher,
          locale,
          Global.enabledParserExts,
        );
        return path.join(fileSource.dirpath, newFilepath);
      }
    }

    const paths = this.getFilepathsOfLocale(locale);

    if (paths.length === 1) return paths[0];

    const pickedPath = picked.get(locale);
    const remember = (filepath: string | undefined) => {
      if (filepath) picked.set(locale, filepath);
      return filepath;
    };

    if (paths.length === 0) {
      if (pickedPath) return pickedPath;
      const input = await window.showInputBox({
        prompt: i18n.t("prompt.enter_file_path_to_store_key", keypath),
        placeHolder: `path/to/${locale}.json`,
        ignoreFocusOut: true,
      });
      return remember(input);
    }

    if (
      Config.targetPickingStrategy === TargetPickingStrategy.MostSimilar &&
      pending.textFromPath
    )
      return this.findBestMatchFile(pending.textFromPath, paths);

    if (
      Config.targetPickingStrategy === TargetPickingStrategy.MostSimilarByKey &&
      keypath
    ) {
      const splitSymbol = Config.namespace
        ? Global.getNamespaceDelimiter()
        : ".";
      const [prefixKey = ""] = keypath.split(splitSymbol);
      const matched = this.findBestMatchFile(
        `${this._localeDirs}/${prefixKey}`,
        paths,
      );
      if (matched.includes(prefixKey)) return matched;
    }

    if (
      Config.targetPickingStrategy === TargetPickingStrategy.FilePrevious &&
      pending.textFromPath
    )
      return this.handleExtractToFilePrevious(
        pending.textFromPath,
        paths,
        keypath,
      );

    if (Config.targetPickingStrategy === TargetPickingStrategy.GlobalPrevious)
      return this.handleExtractToGlobalPrevious(paths, keypath);

    return pickedPath ?? remember(await this.promptPathToSave(paths, keypath));
  }

  async promptPathToSave(paths: string[], keypath: string) {
    const result = await window.showQuickPick(
      paths.map((i) => ({
        label: `$(file) ${path.basename(i)}`,
        description: path.relative(this.rootpath, i),
        path: i,
      })),
      {
        placeHolder: i18n.t("prompt.select_file_to_store_key", keypath),
        ignoreFocusOut: true,
      },
    );

    return result?.path;
  }

  /**
   * Extract text to current file's previous selected locale file
   *
   * @param fromPath: path of current extracting file
   * @param paths: paths of locale files
   * @param keypath
   */
  async handleExtractToFilePrevious(
    fromPath: string,
    paths: string[],
    keypath: string,
  ): Promise<string | undefined> {
    const cacheKey = "perFilePickingTargets";
    const pickingTargets = getCache<Record<string, string | undefined>>(
      cacheKey,
      {},
    );
    const cachedPath = pickingTargets[fromPath];

    if (cachedPath) return cachedPath;

    const newPath = await this.promptPathToSave(paths, keypath);
    pickingTargets[fromPath] = newPath;
    setCache(cacheKey, pickingTargets);

    return newPath;
  }

  /**
   * Extract text to previous selected locale file (includes selection made in
   * other files)
   *
   * @param paths: paths of locale files
   * @param keypath
   */
  async handleExtractToGlobalPrevious(
    paths: string[],
    keypath: string,
  ): Promise<string | undefined> {
    const cacheKey = "globalPickingTargets";
    const pickingTarget = getCache<string | undefined>(cacheKey);

    if (pickingTarget) return pickingTarget;

    const newPath = await this.promptPathToSave(paths, keypath);

    setCache(cacheKey, newPath);

    return newPath;
  }

  findBestMatchFile(fromPath: string, paths: string[]): string {
    return findBestMatch(fromPath, paths).bestMatch.target;
  }

  async write(pendings: PendingWrite | PendingWrite[]) {
    if (!Array.isArray(pendings)) pendings = [pendings];

    pendings = pendings.filter((i) => i);

    const distributed: Record<string, PendingWrite[]> = {};

    // distribute pendings writes by files
    for (const pending of pendings) {
      const filepath =
        pending.filepath || (await this.requestMissingFilepath(pending));
      if (!filepath) {
        Log.info(
          `💥 Unable to find path for writing ${JSON.stringify(pending)}`,
        );
        continue;
      }

      if (Config.namespace)
        pending.namespace =
          pending.namespace || this._files[filepath]?.namespace;

      (distributed[filepath] ??= []).push(pending);
    }

    try {
      for (const [filepath, pendings] of Object.entries(distributed)) {
        const ext = path.extname(filepath);
        const parser = Global.getMatchedParser(ext);
        if (!parser)
          throw new AllyError(ErrorType.unsupported_file_type, undefined, ext);
        if (parser.readonly || Config.readonly)
          throw new AllyError(ErrorType.write_in_readonly_mode);

        Log.info(`💾 Writing ${filepath}`);

        const locale = pendings[0]?.locale ?? Config.sourceLanguage;
        const processingContext = { locale, targetFile: filepath };

        let modified: object = {};
        if (fs.existsSync(filepath))
          modified = this.preprocessData(
            await parser.load(filepath),
            processingContext,
          );

        for (const pending of pendings) {
          let keypath = pending.keypath;

          if (Global.namespaceEnabled) {
            const node = this.getNodeByKey(keypath);
            keypath = NodeHelper.getPathWithoutNamespace(
              keypath,
              node,
              pending.namespace,
            );
          }

          modified = applyPendingToObject(
            modified,
            keypath,
            pending.value,
            await Global.requestKeyStyle(),
          );
        }

        const processed = this.deprocessData(modified, processingContext);

        const compare =
          Config.sortCompare === "locale"
            ? getLocaleCompare(Config.sortLocale, locale)
            : undefined;
        await parser.save(filepath, processed, Config.sortKeys, compare);

        const file = this._files[filepath];
        if (file) {
          file.value = modified;
          file.mtime = this.getMtime(filepath);
        }
      }
    } catch (e) {
      this.update();
      throw e;
    }

    this.update();
  }

  canHandleWrites(pending: PendingWrite) {
    return !pending.features?.VueSfc && !pending.features?.FluentVueSfc;
  }

  async renameKey(oldkey: string, newkey: string) {
    const edit = new WorkspaceEdit();

    oldkey = this.rewriteKeys(oldkey, "source");
    newkey = this.rewriteKeys(newkey, "reference");

    const locations = await Analyst.getAllOccurrenceLocations(oldkey);

    for (const { uri, range } of locations) {
      const document = await workspace.openTextDocument(uri);
      const text = document.getText(range);
      edit.replace(uri, range, getRenamedText(text, oldkey, newkey));
    }

    await this.renameKeyInLocales(oldkey, newkey);
    try {
      await Global.reviews.renameKey(oldkey, newkey);
    } catch (e) {
      // the messages have their new name, so the code needs it too
      Log.error(e);
    }

    return edit;
  }

  async renameKeyInLocales(oldkey: string, newkey: string) {
    const writes = Object.entries(this._files).flatMap(([filepath, file]) => {
      const oldpath = this.getPathInFile(oldkey, file);
      const value =
        oldpath === undefined ? undefined : get(file.value, oldpath);
      if (value === undefined) return [];

      const { locale } = file;
      // the namespace is a part of the key, a new one is another file
      const target =
        this.getPathInFile(newkey, file) === undefined
          ? this.files.find(
              (f) =>
                f.locale === locale &&
                f.namespace &&
                this.getPathInFile(newkey, f) !== undefined,
            )
          : file;
      if (!target)
        throw new Error(i18n.t("prompt.no_file_for_key", newkey, locale));

      return [
        { value: undefined, keypath: oldkey, filepath, locale },
        { value, keypath: newkey, filepath: target.filepath, locale },
      ];
    });

    if (!writes.length) return;

    await this.write(writes);
  }

  /** The path of a key inside a file, when the file can hold it. */
  private getPathInFile(keypath: string, { namespace }: ParsedFile) {
    if (!Global.namespaceEnabled || !namespace) return keypath;
    if (!keypath.startsWith(`${namespace}.`)) return undefined;
    return keypath.slice(namespace.length + 1);
  }

  getNamespaceFromFilepath(filepath: string) {
    return this._files[filepath]?.namespace;
  }

  private getFileInfo(dirpath: string, relativePath: string) {
    const fullpath = path.resolve(dirpath, relativePath);
    const ext = path.extname(relativePath);

    const pathMatcher = this._pathMatchers.find((r) =>
      r.regex.test(relativePath),
    );
    if (!pathMatcher) return;

    const { regex, matcher } = pathMatcher;
    const groups = regex.exec(relativePath)?.groups;
    const namespace = groups?.namespace?.replace(/\//g, ".");
    const locale = groups?.locale
      ? Config.normalizeLocale(groups.locale, "")
      : Config.sourceLanguage;

    if (!locale) return;

    const parser = Global.getMatchedParser(ext);

    return {
      locale,
      parser,
      ext,
      namespace,
      fullpath,
      matcher,
    };
  }

  private async loadFile(dirpath: string, relativePath: string) {
    try {
      const result = this.getFileInfo(dirpath, relativePath);
      if (!result) return;
      const { locale, parser, namespace, fullpath: filepath, matcher } = result;
      if (!parser) return;
      if (!locale) return;

      const mtime = this.getMtime(filepath);

      Log.info(`📑 Loading (${locale}) ${relativePath} [${mtime}]`, 1);

      let data = await parser.load(filepath);

      data = this.preprocessData(data, { locale, targetFile: filepath });

      const value = Config.disablePathParsing ? data : unflatten(data);

      this._files[filepath] = {
        filepath,
        dirpath,
        locale,
        value,
        mtime,
        namespace,
        readonly: parser.readonly || Config.readonly,
        matcher,
      };

      return true;
    } catch (e) {
      Log.info(`🐛 Failed to load ${relativePath}`, 2);
      Log.error(e, false);
    }
  }

  private async loadDirectory(searchingPath: string) {
    const files = await fg("**/*.*", {
      cwd: searchingPath,
      onlyFiles: true,
      ignore: ["node_modules/**", "vendors/**", ...Config.ignoreFiles],
      deep: Config.includeSubfolders ? undefined : 2,
    });

    // parse files in parallel batches, except for parsers that spawn a process per file
    const sequential: string[] = [];
    const parallel: string[] = [];
    for (const relative of files) {
      if (Global.getMatchedParser(path.extname(relative))?.spawnsProcess)
        sequential.push(relative);
      else parallel.push(relative);
    }

    for (let i = 0; i < parallel.length; i += LOAD_CONCURRENCY) {
      const chunk = parallel.slice(i, i + LOAD_CONCURRENCY);
      await Promise.all(
        chunk.map((relative) => this.loadFile(searchingPath, relative)),
      );
    }

    for (const relative of sequential)
      await this.loadFile(searchingPath, relative);
  }

  private getMtime(filepath: string) {
    try {
      return fs.statSync(filepath).mtimeMs;
    } catch {
      return 0;
    }
  }

  private getRelativePath(filepath: string) {
    let dirpath = this._localeDirs.find((dir) =>
      filepath.startsWith(dir + path.sep),
    );
    if (!dirpath) return;

    let relative = path.relative(dirpath, filepath);

    if (process.platform === "win32") {
      relative = relative.replace(/\\/g, "/");
      dirpath = dirpath.replace(/\\/g, "/");
    }

    return { dirpath, relative };
  }

  private async onFileChanged(type: FileChangeType, changedPath: string) {
    const filepath = path.resolve(changedPath);

    // not tracking
    if (type !== "create" && !this._files[filepath]) return;

    // not a locale file any enabled parser can load
    if (type === "create" && !Global.getMatchedParser(path.extname(filepath)))
      return;

    // already up-to-date
    if (
      type !== "change" &&
      this._files[filepath]?.mtime === this.getMtime(filepath)
    ) {
      Log.info(`🔄 Skipped on loading "${filepath}" (same mtime)`);
      return;
    }

    const { dirpath, relative } = this.getRelativePath(filepath) || {};
    if (!dirpath || !relative) return;

    Log.info(`🔄 File changed (${type}) ${relative}`);

    // full reload if configured
    if (Config.fullReloadOnChanged) {
      this.throttledFullReload();
      return;
    }

    switch (type) {
      case "delete":
        delete this._files[filepath];
        this.throttledUpdate();
        break;

      case "create":
      case "change":
        this.throttledLoadFile(dirpath, relative);
        break;
    }
  }

  private async watchOn(rootPath: string) {
    Log.info(`\n👀 Watching change on ${rootPath}`);
    const watcher = workspace.createFileSystemWatcher(
      new RelativePattern(rootPath, "**/*"),
    );

    const notify = (type: FileChangeType) => (uri: Uri) => {
      setTimeout(
        () => this.onFileChanged(type, uri.fsPath),
        FILEWATCHER_TIMEOUT,
      );
    };

    this._disposables.push(
      watcher,
      watcher.onDidChange(notify("change")),
      watcher.onDidCreate(notify("create")),
      watcher.onDidDelete(notify("delete")),
    );
  }

  private updateLocalesTree() {
    this._flattenLocaleTree = {};
    const root = new LocaleTree({ keypath: "" });

    if (Global.namespaceEnabled) {
      const namespaces = uniq(this.files.map((f) => f.namespace));
      for (const ns of namespaces) {
        const files = this.files.filter((f) => f.namespace === ns);

        for (const file of files) {
          const value = ns ? set({}, ns, file.value) : file.value;
          this.updateTree(root, value, "", "", {
            ...file,
            meta: { namespace: file.namespace },
          });
        }
      }
    } else {
      for (const file of this.files)
        this.updateTree(root, file.value, "", "", file);
    }
    this._localeTree = root;
  }

  private update() {
    try {
      this.updateLocalesTree();
      this._onDidChange.fire(this.name);
      Log.info("✅ Loading finished\n");
    } catch (e) {
      Log.error(e);
    }
  }

  private async findLocaleDirs() {
    this._files = {};
    this._localeDirs = [];
    const localesPaths = this.localesPaths;
    if (localesPaths?.length) {
      try {
        const localeDirs = await fg(localesPaths, {
          cwd: this.rootpath,
          onlyDirectories: true,
        });

        if (localesPaths.includes(".")) localeDirs.push(".");

        this._localeDirs = uniq(
          localeDirs.map((p) => path.resolve(this.rootpath, p)),
        );
      } catch (e) {
        Log.error(e);
      }
    }

    if (this._localeDirs.length === 0) {
      Log.info("\n⚠ No locales paths.");
      return false;
    }

    return true;
  }

  private async loadAll(watch = true) {
    for (const pathname of this._localeDirs) {
      try {
        Log.info(`\n📂 Loading locales under ${pathname}`);
        await this.loadDirectory(pathname);
        if (watch) this.watchOn(pathname);
        if (!this.files.length)
          window.showWarningMessage(i18n.t("prompt.no_locale_loaded"));
      } catch (e) {
        Log.error(e);
      }
    }
  }
}
