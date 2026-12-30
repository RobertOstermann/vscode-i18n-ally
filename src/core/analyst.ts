import fs from "fs";
import _, { uniq } from "lodash";
import micromatch from "micromatch";
import { extname } from "path";
import type { TextDocument } from "vscode";
import {
  EventEmitter,
  Location,
  ProgressLocation,
  Range,
  Uri,
  window,
  workspace,
} from "vscode";

import { i18n } from "@/i18n";
import { gitignoredGlob } from "@/utils/glob";
import { getExtOfLanguageId } from "@/utils/languageId";
import { Log } from "@/utils/log";

import { Config } from "./config";
import { CurrentFile } from "./currentFile";
import { Global } from "./global";
import { KeyDetector } from "./keyDetector";
import type { KeyOccurrence, KeyUsage, UsageReport } from "./types";

const SCAN_CONCURRENCY = 16;

export class Analyst {
  // occurrences per file, so a single file can be updated without touching the rest
  private static _cache: Map<string, KeyOccurrence[]> | null = null;
  // derived lookups, rebuilt lazily after the cache changes
  private static _flatCache: KeyOccurrence[] | null = null;
  private static _byKeyCache: Map<string, KeyOccurrence[]> | null = null;
  private static _scanning: Promise<Map<string, KeyOccurrence[]>> | null = null;
  static readonly _onDidUsageReportChanged = new EventEmitter<UsageReport>();
  static readonly onDidUsageReportChanged =
    Analyst._onDidUsageReportChanged.event;

  static invalidateCache() {
    this._cache = null;
    this._scanning = null;
    this.invalidateDerivedCache();
  }

  static invalidateCacheOf(filepath: string) {
    if (this._cache?.delete(filepath)) this.invalidateDerivedCache();
  }

  private static invalidateDerivedCache() {
    this._flatCache = null;
    this._byKeyCache = null;
  }

  private static getFlatCache(cache: Map<string, KeyOccurrence[]>) {
    this._flatCache ??= Array.from(cache.values()).flat();
    return this._flatCache;
  }

  private static getByKeyCache(cache: Map<string, KeyOccurrence[]>) {
    if (!this._byKeyCache) {
      const byKey = new Map<string, KeyOccurrence[]>();
      for (const occurrence of this.getFlatCache(cache)) {
        const list = byKey.get(occurrence.keypath);
        if (list) list.push(occurrence);
        else byKey.set(occurrence.keypath, [occurrence]);
      }
      this._byKeyCache = byKey;
    }
    return this._byKeyCache;
  }

  static watch() {
    return workspace.onDidSaveTextDocument((doc) => this.updateCache(doc));
  }

  static hasCache() {
    return !!this._cache;
  }

  static refresh() {
    if (this.hasCache()) this.analyzeUsage(true);
  }

  private static async updateCache(doc: TextDocument) {
    if (!this._cache) return;
    if (!Global.isLanguageIdSupported(doc.languageId)) return;

    const filepath = doc.uri.fsPath;
    Log.info(`🔄 Update usage cache of ${filepath}`);
    const occurrences = await this.getOccurrencesOfText(doc, filepath);
    this._cache.set(filepath, occurrences);
    this.invalidateDerivedCache();
  }

  private static async enumerateDocumentPaths() {
    const root = Global.rootpath;
    const files = await gitignoredGlob(Global.getSupportLangGlob(), root);
    return files.filter((f) => !fs.lstatSync(f).isDirectory());
  }

  /**
   * Resolve the languageId for a file extension, only if it is unambiguous
   * among the enabled frameworks (e.g. `.php` could be `php` or `blade`).
   */
  private static getLanguageIdOfPath(filepath: string): string | undefined {
    const ext = extname(filepath).slice(1);
    const candidates = uniq(
      Global.enabledFrameworks
        .flatMap((f) => f.languageIds)
        .filter((id) => getExtOfLanguageId(id) === ext),
    );
    return candidates.length === 1 ? candidates[0] : undefined;
  }

  private static async getOccurrencesOfFile(filepath: string) {
    try {
      let doc = workspace.textDocuments.find(
        (doc) => doc.uri.fsPath === filepath,
      );
      let fromDisk = false;
      if (!doc) {
        // Avoid `workspace.openTextDocument` for every file in the workspace:
        // it is slow and notifies every other extension (TS server, ESLint, ...)
        // of thousands of opened documents, which can stall the extension host.
        const languageId = this.getLanguageIdOfPath(filepath);
        if (languageId) {
          const text = await fs.promises.readFile(filepath, "utf-8");
          doc = {
            uri: Uri.file(filepath),
            languageId,
            getText: () => text,
          } as TextDocument;
          fromDisk = true;
        } else {
          doc = await workspace.openTextDocument(Uri.file(filepath));
        }
      }
      // documents read from disk are not tracked by change events,
      // so keep them out of KeyDetector's per-document cache
      if (fromDisk) KeyDetector.invalidateKeysCacheOf(filepath);
      const occurrences = await this.getOccurrencesOfText(doc, filepath);
      if (fromDisk) KeyDetector.invalidateKeysCacheOf(filepath);
      return occurrences;
    } catch (e) {
      Log.error(`Failed to scan usages of ${filepath}`);
      Log.error(e, false);
      return [];
    }
  }

  private static async scanAllOccurrences() {
    return await window.withProgress(
      {
        location: ProgressLocation.Window,
        title: i18n.t("prompt.scanning_usages"),
      },
      async () => {
        const filepaths = await this.enumerateDocumentPaths();
        const occurrences = new Map<string, KeyOccurrence[]>();
        for (let i = 0; i < filepaths.length; i += SCAN_CONCURRENCY) {
          const chunk = filepaths.slice(i, i + SCAN_CONCURRENCY);
          const results = await Promise.all(
            chunk.map((f) => this.getOccurrencesOfFile(f)),
          );
          chunk.forEach((f, idx) => occurrences.set(f, results[idx] ?? []));
        }
        return occurrences;
      },
    );
  }

  private static async getOccurrencesOfText(
    doc: TextDocument,
    filepath: string,
  ) {
    const keys = KeyDetector.getKeys(doc);
    return keys.map(({ start, end, key }): KeyOccurrence => {
      return { keypath: key, start, end, filepath };
    });
  }

  static async getAllOccurrences(targetKey?: string, useCache = true) {
    if (!useCache) this.invalidateCache();

    let cache = this._cache;
    if (!cache) {
      // Share a single in-flight scan between concurrent callers
      // (references, usage report, rename, ...) instead of starting one each.
      if (!this._scanning) {
        const scanning = this.scanAllOccurrences();
        this._scanning = scanning;
        scanning
          .then((occurrences) => {
            if (this._scanning === scanning) {
              this._cache = occurrences;
              this.invalidateDerivedCache();
            }
          })
          .catch((e) => Log.error(e))
          .finally(() => {
            if (this._scanning === scanning) this._scanning = null;
          });
      }
      cache = await this._scanning;
    }

    if (targetKey) return [...(this.getByKeyCache(cache).get(targetKey) || [])];
    return this.getFlatCache(cache);
  }

  static async getAllOccurrenceLocations(targetKey: string) {
    const occurrences = await this.getAllOccurrences(targetKey);
    return await Promise.all(occurrences.map((o) => this.getLocationOf(o)));
  }

  static async getLocationOf(occurrence: KeyOccurrence) {
    const document =
      workspace.textDocuments.find(
        (doc) => doc.uri.fsPath === occurrence.filepath,
      ) || (await workspace.openTextDocument(occurrence.filepath));
    const range = new Range(
      document.positionAt(occurrence.start),
      document.positionAt(occurrence.end),
    );
    return new Location(document.uri, range);
  }

  static normalizeKey(key: string) {
    return key.replace(/\[(.*)\]/g, ".$1");
  }

  private static _normalizedKeysCache: WeakMap<object, string[]> =
    new WeakMap();

  /**
   * Normalized keys of the current loader, cached until the locale tree is
   * rebuilt. Do not mutate the returned array.
   */
  static getNormalizedKeys(): readonly string[] {
    const flatten = CurrentFile.loader.flattenLocaleTree;
    let keys = this._normalizedKeysCache.get(flatten);
    if (!keys) {
      keys = uniq(Object.keys(flatten).map((i) => this.normalizeKey(i)));
      this._normalizedKeysCache.set(flatten, keys);
    }
    return keys;
  }

  private static _normalizedKeySetCache: WeakMap<
    readonly string[],
    Set<string>
  > = new WeakMap();

  static getNormalizedKeySet(): Set<string> {
    const keys = this.getNormalizedKeys();
    let set = this._normalizedKeySetCache.get(keys);
    if (!set) {
      set = new Set(keys);
      this._normalizedKeySetCache.set(keys, set);
    }
    return set;
  }

  static async analyzeUsage(useCache = true): Promise<UsageReport> {
    const occurrences = await this.getAllOccurrences(undefined, useCache);
    const usages: KeyUsage[] = _(occurrences)
      .groupBy("keypath")
      .entries()
      .map(([keypath, occurrences]) => ({ keypath, occurrences }))
      .value();

    const keysInUseConfig = Config.keysInUse;
    // all the keys you have
    const allKeys = this.getNormalizedKeys();
    const allKeysSet = this.getNormalizedKeySet();
    // keys occur in your code
    const inUseKeys = uniq(
      [...usages.map((i) => i.keypath), ...keysInUseConfig].map((i) =>
        this.normalizeKey(i),
      ),
    );
    const inUseKeysSet = new Set(inUseKeys);
    // keys in use
    const activeKeys = inUseKeys.filter((i) => allKeysSet.has(i));
    const activeKeysSet = new Set(activeKeys);
    // keys not in use
    const keysInUseMatchers = keysInUseConfig.map((p) => micromatch.matcher(p));
    const isKeyInUseByConfig = (key: string) =>
      keysInUseMatchers.some((m) => m(key));
    let idleKeys = allKeys
      .filter((i) => !inUseKeysSet.has(i))
      .filter((i) => !isKeyInUseByConfig(i));
    // keys in use, but actually you don't have them
    let missingKeys = inUseKeys.filter((i) => !allKeysSet.has(i));

    const rules = Global.derivedKeyRules;
    // remove derived keys from idle, if the source key is in use
    idleKeys = idleKeys.filter((key) => {
      for (const r of rules) {
        const match = r.exec(key);
        if (match?.[1] && activeKeysSet.has(match[1])) return false;
      }
      return true;
    });

    // for derived keys whose source key is considered missing
    // (is actually in use, could be a nested pluralization key scenario)
    // - add the source key to active
    // - remove the source key from missing
    // - remove the derived key from idle
    const missingKeysSet = new Set(missingKeys);
    const missingKeysShouldBeActive = new Set<string>();
    idleKeys = idleKeys.filter((key) => {
      for (const r of rules) {
        const match = r.exec(key);
        if (match?.[1] && missingKeysSet.has(match[1])) {
          missingKeysShouldBeActive.add(match[1]);
          return false;
        }
      }
      return true;
    });
    for (const key of missingKeysShouldBeActive) activeKeysSet.add(key);
    missingKeys = missingKeys.filter((i) => !missingKeysShouldBeActive.has(i));
    const finalMissingKeysSet = new Set(missingKeys);

    const report = {
      active: usages.filter((i) => activeKeysSet.has(i.keypath)),
      missing: usages.filter((i) => finalMissingKeysSet.has(i.keypath)),
      idle: idleKeys.map((i) => ({ keypath: i, occurrences: [] })),
    };

    this._onDidUsageReportChanged.fire(report);
    return report;
  }
}
