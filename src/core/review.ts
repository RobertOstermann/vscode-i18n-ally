import fs from "fs";
import * as YAML from "js-yaml";
import { get, set } from "lodash";
import { nanoid } from "nanoid";
import path from "path";
import type { FileSystemWatcher } from "vscode";
import { EventEmitter, workspace } from "vscode";

import { FILEWATCHER_TIMEOUT } from "@/meta";
import { cleanObject } from "@/utils/cleanObject";
import { Log } from "@/utils/log";
import { promptEdit } from "@/utils/prompts";

import { Config } from "./config";
import { CurrentFile } from "./currentFile";
import { renameEntries } from "./renamedText";
import type {
  PendingWrite,
  ReviewComment,
  ReviewCommentWithMeta,
  ReviewData,
  TranslationCandidate,
  TranslationCandidateWithMeta,
} from "./types";

export class Reviews {
  private filepath = "";
  private data: ReviewData = { reviews: {} };
  private _fileWatcher: FileSystemWatcher | undefined;
  private mtime = 0;

  private _onDidChange: EventEmitter<string | undefined> = new EventEmitter();
  readonly onDidChange = this._onDidChange.event;

  init(rootpath: string) {
    this._fileWatcher?.dispose();
    this.filepath = path.join(rootpath, ".vscode/i18n-ally-reviews.yml");

    this._fileWatcher = workspace.createFileSystemWatcher(this.filepath);
    const reload = () =>
      setTimeout(() => void this.load(), FILEWATCHER_TIMEOUT);
    this._fileWatcher.onDidChange(reload);
    this._fileWatcher.onDidCreate(reload);
    this._fileWatcher.onDidDelete(reload);

    return this.load();
  }

  private set(
    key: string,
    field: string,
    value?: any,
    locale?: string,
    save = true,
  ) {
    set(this.data, this.getPath(key, field, locale), value);

    this._onDidChange.fire(key);
    if (save) return this.save();
  }

  private get(key: string, field: string, locale?: string) {
    return get(this.data, this.getPath(key, field, locale));
  }

  private getPath(key: string, field: string, locale?: string) {
    return locale
      ? ["reviews", key, "locales", locale, field]
      : ["reviews", key, field];
  }

  setDescription(key: string, description?: string) {
    return this.set(key, "description", description);
  }

  getDescription(key: string): string | undefined {
    return this.get(key, "description");
  }

  async setTranslationCandidates(
    items: {
      key: string;
      locale: string;
      translation?: TranslationCandidate;
    }[],
  ) {
    for (const { key, translation, locale } of items)
      this.set(key, "translation_candidate", translation, locale, false);
    await this.save();
  }

  getTranslationCandidate(
    key: string,
    locale: string,
  ): TranslationCandidate | undefined {
    return this.get(key, "translation_candidate", locale);
  }

  async applyTranslationCandidates(
    candidates: { keypath: string; locale: string }[],
  ) {
    const pendings: PendingWrite[] = [];

    for (const { keypath, locale } of candidates) {
      const translation = this.getTranslationCandidate(keypath, locale);
      if (!translation) continue;

      pendings.push({
        keypath,
        locale,
        value: translation.text,
      });
    }
    await CurrentFile.loader.write(pendings);

    for (const { keypath, locale } of candidates)
      await this.discardTranslationCandidate(keypath, locale, false);

    await this.save();
  }

  async applyTranslationCandidate(
    key: string,
    locale: string,
    override?: string,
  ) {
    const translation = this.getTranslationCandidate(key, locale);
    if (!translation) return;

    await CurrentFile.loader.write({
      keypath: key,
      locale,
      value: override || translation.text,
    });

    await this.discardTranslationCandidate(key, locale);
  }

  async discardTranslationCandidate(
    key: string,
    locale: string,
    save?: boolean,
  ) {
    await this.set(key, "translation_candidate", undefined, locale, save);
  }

  async promptEditTranslation(key: string, locale: string) {
    const tc = this.getTranslationCandidate(key, locale);
    if (!tc)
      throw new ReferenceError(
        `No translation candidate found for ${key} on ${locale}`,
      );
    const value = await promptEdit(key, locale, tc.text);
    if (value) await this.applyTranslationCandidate(key, locale, value);
  }

  /** Keeps the description, comments and translations of a renamed key. */
  async renameKey(oldkey: string, newkey: string) {
    const reviews = renameEntries(this.data.reviews, oldkey, newkey);
    if (!reviews) return;

    this.data.reviews = reviews;
    this._onDidChange.fire(undefined);
    await this.save();
  }

  getReviews(key: string) {
    return this.data.reviews[key] || {};
  }

  addComment(key: string, locale: string, comment: Partial<ReviewComment>) {
    const comments = this.get(key, "comments", locale) || [];
    comments.push({
      user: Config.reviewUser,
      id: nanoid(),
      ...comment,
      time: new Date().toISOString(),
    });
    return this.set(key, "comments", comments, locale);
  }

  editComment(
    key: string,
    locale: string,
    data: Partial<ReviewComment> & { id: string },
  ) {
    const comments: ReviewComment[] = this.get(key, "comments", locale) || [];
    const comment = comments.find((i) => i.id === data.id);
    if (comment) {
      Object.assign(comment, data);
      return this.set(key, "comments", comments, locale);
    }
  }

  getComments(key: string, locale: string, hideResolved = true) {
    const comments: ReviewComment[] = this.get(key, "comments", locale) || [];
    if (hideResolved) return comments.filter((i) => !i.resolved);
    else return comments;
  }

  getCommentById(key: string, locale: string, id: string) {
    const comments = this.getComments(key, locale, false);
    const comment = comments.find((i) => i.id === id);
    return comment;
  }

  getCommentsByLocale(
    locale: string,
    hideResolved = true,
  ): ReviewCommentWithMeta[] {
    return Object.keys(this.data.reviews).flatMap((keypath) =>
      this.getComments(keypath, locale, hideResolved).map((comment) => ({
        ...comment,
        locale,
        keypath,
      })),
    );
  }

  getTranslationCandidatesLocale(locale: string) {
    return Object.keys(this.data.reviews).flatMap(
      (keypath): TranslationCandidateWithMeta[] => {
        const candidate = this.getTranslationCandidate(keypath, locale);
        return candidate ? [{ ...candidate, locale, keypath }] : [];
      },
    );
  }

  async resolveComment(key: string, locale: string, id: string) {
    const comments = this.getComments(key, locale, false);
    const comment = comments.find((i) => i.id === id);

    if (comment) {
      if (Config.reviewRemoveCommentOnResolved)
        comments.splice(comments.indexOf(comment), 1);
      else comment.resolved = true;
      await this.set(key, "comments", comments, locale);
      return comment;
    }
  }

  async applySuggestion(key: string, locale: string, id: string) {
    const comment = this.getCommentById(key, locale, id);
    if (comment?.suggestion) {
      await CurrentFile.loader.write({
        keypath: key,
        locale,
        value: comment.suggestion,
      });
      await this.resolveComment(key, locale, id);
    }
  }

  private async load() {
    if (fs.existsSync(this.filepath)) {
      if (fs.statSync(this.filepath).mtimeMs === this.mtime) return;

      Log.info("📤 Loading review data");
      try {
        const content = await fs.promises.readFile(this.filepath, "utf-8");
        this.data = (YAML.load(content) as ReviewData | null) || {
          reviews: {},
        };
      } catch (e) {
        // keep what is loaded, the file may be in the middle of a merge
        Log.error(e);
        return;
      }
    } else {
      this.data = { reviews: {} };
    }
    this.data.reviews ??= {};
    this._onDidChange.fire(undefined);
  }

  private async save() {
    Log.info("📥 Saving review data");
    const cleaned = cleanObject(this.data) ?? {};
    this.data = { reviews: {}, ...cleaned };
    let content = YAML.dump(cleaned, { skipInvalid: true });
    content = `# Review comments generated by i18n-ally. Please commit this file.\n\n${content}`;
    await fs.promises.mkdir(path.dirname(this.filepath), { recursive: true });
    await fs.promises.writeFile(this.filepath, content, "utf-8");
    this.mtime = fs.statSync(this.filepath).mtimeMs;
  }
}
