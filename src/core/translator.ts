import { groupBy } from "lodash";
import { commands, EventEmitter, ProgressLocation, window } from "vscode";

import { Commands } from "@/commands/commands";
import type { Loader } from "@/core/loaders/loader";
import { i18n } from "@/i18n";
import { Translator as TranslateEngine } from "@/translators";
import type { TranslationResult } from "@/translators/queue";
import { splitMessages, TranslationQueue } from "@/translators/queue";
import { Log } from "@/utils/log";

import { Config } from "./config";
import { AllyError, ErrorType } from "./errors";
import { Global } from "./global";
import type { LocaleNode, LocaleRecord, LocaleTree } from "./nodes";

export interface TranslateJob {
  loader: Loader;
  locale: string;
  keypath: string;
  source: string;
  filepath?: string;
}

interface TranslatedJob {
  job: TranslateJob;
  text: string;
}

export type AcceptableTranslateItem =
  | LocaleNode
  | LocaleRecord
  | { locale: string; keypath: string; type: undefined };

export class Translator {
  private static translatingKeys: { keypath: string; locale: string }[] = [];
  private static _onDidChange = new EventEmitter<void>();
  static readonly onDidChange = Translator._onDidChange.event;
  private static _translator = new TranslateEngine();

  // #region utils
  private static start(jobs: TranslateJob[]) {
    const keys = jobs.map(({ keypath, locale }) => ({ keypath, locale }));
    this.translatingKeys = [...this.translatingKeys, ...keys];
    this._onDidChange.fire();

    return () => {
      const ended = new Set(keys);
      this.translatingKeys = this.translatingKeys.filter((i) => !ended.has(i));
      this._onDidChange.fire();
    };
  }

  /** What is being translated at the moment. */
  static get current(): readonly { keypath: string; locale: string }[] {
    return this.translatingKeys;
  }

  static isTranslating(node: LocaleNode | LocaleRecord | LocaleTree) {
    if (node.type === "record")
      return !!this.translatingKeys.find(
        (i) => i.keypath === node.keypath && i.locale === node.locale,
      );
    if (node.type === "node")
      return !!this.translatingKeys.find((i) => i.keypath === node.keypath);
    if (node.type === "tree")
      return !!this.translatingKeys.find((i) =>
        i.keypath.startsWith(node.keypath),
      );
    return false;
  }

  private static getValueOfKey(
    loader: Loader,
    keypath: string,
    sourceLanguage: string,
  ) {
    const sourceNode = loader.getNodeByKey(keypath);
    if (!sourceNode) {
      if (Config.translateFallbackToKey) return keypath;
      return "";
    }

    const sourceRecord = sourceNode.locales[sourceLanguage];
    if (!sourceRecord || !sourceRecord.value) {
      if (Config.translateFallbackToKey) return keypath;
      return "";
    }

    return sourceRecord.value;
  }
  // #endregion

  static async translateNodes(
    loader: Loader,
    nodes: AcceptableTranslateItem[],
    sourceLanguage: string,
    targetLocales?: string[],
  ) {
    if (!nodes.length) return;

    const jobs = this.getTranslateJobs(
      loader,
      nodes,
      sourceLanguage,
      targetLocales,
    );

    if (!jobs.length) {
      window.showInformationMessage(i18n.t("prompt.translate_no_jobs"));
      return;
    }

    if (jobs.length > 1) {
      const Yes = i18n.t("prompt.button_yes");
      const result = await window.showWarningMessage(
        i18n.t("prompt.translate_multiple_confirm", jobs.length),
        { modal: true },
        Yes,
      );
      if (result !== Yes) return;
    }

    window.withProgress(
      {
        location: ProgressLocation.Notification,
        title: i18n.t("prompt.translate_in_progress"),
        cancellable: true,
      },
      async (progress, token) => {
        const successJobs: TranslateJob[] = [];
        const failedJobs: [TranslateJob, Error][] = [];
        const cancelledJobs: TranslateJob[] = [];
        const total = jobs.length;

        const report = (increment: number) => {
          const [first] = jobs;
          const finished =
            successJobs.length + failedJobs.length + cancelledJobs.length;
          const message =
            first && total === 1
              ? `"${first.keypath}" (${first.source}->${first.locale})`
              : `${finished}/${total}`;
          progress.report({ increment: (increment / total) * 100, message });
        };
        report(0);

        const controller = new AbortController();
        const listener = token.onCancellationRequested(() =>
          controller.abort(),
        );
        const queue = new TranslationQueue({
          translator: this._translator,
          engines: Config.translateEngines,
          parallels: Config.translateParallels,
          signal: controller.signal,
        });

        // one batch after the other, they may be for the same file
        let saving = Promise.resolve();

        await Promise.all(
          this.getBatches(jobs).map(async (batch) => {
            const results = await this.translateBatch(queue, batch);
            const translated: TranslatedJob[] = [];
            const failed: [TranslateJob, Error][] = [];

            batch.forEach(({ job }, index) => {
              const result = results[index]!;
              if ("text" in result) translated.push({ job, text: result.text });
              else if ("error" in result) failed.push([job, result.error]);
              else cancelledJobs.push(job);
            });
            failedJobs.push(...failed);

            saving = saving.then(async () => {
              try {
                await this.saveTranslations(loader, translated);
                successJobs.push(...translated.map(({ job }) => job));
              } catch (e) {
                for (const { job } of translated)
                  failedJobs.push([job, e as Error]);
              }
              report(batch.length);
            });
            await saving;
          }),
        );
        listener.dispose();

        // translating done
        const [job] = successJobs;
        if (job && successJobs.length === 1) {
          (async () => {
            const editButton = i18n.t("prompt.translate_edit_translated");
            const result = await window.showInformationMessage(
              i18n.t("prompt.translate_done_single", job.keypath),
              editButton,
            );
            if (result === editButton)
              commands.executeCommand(Commands.edit_key, {
                keypath: job.keypath,
                locale: job.locale,
              });
          })();
        } else if (successJobs.length > 0) {
          window.showInformationMessage(
            i18n.t("prompt.translate_done_multiple", successJobs.length),
          );
        }

        if (failedJobs.length) {
          for (const [job, error] of failedJobs) {
            Log.info(
              `🌎⚠️ Failed to translate "${job.keypath}" (${job.source}->${job.locale})`,
            );
            Log.error(error, false);
          }

          const [failedJob] = failedJobs.map(([job]) => job);
          Log.error(
            failedJob && failedJobs.length === 1
              ? i18n.t(
                  "prompt.translate_failed_single",
                  failedJob.keypath,
                  failedJob.locale,
                )
              : i18n.t("prompt.translate_failed_multiple", failedJobs.length),
          );
        }

        if (cancelledJobs.length)
          window.showInformationMessage(
            i18n.t("prompt.translate_cancelled_multiple", cancelledJobs.length),
          );
      },
    );
  }

  static getTranslateJobs(
    loader: Loader,
    nodes: AcceptableTranslateItem[],
    sourceLanguage: string,
    targetLocales?: string[],
  ): TranslateJob[] {
    const jobs: TranslateJob[] = [];

    const pushRecord = (node: LocaleRecord, force = false) => {
      if (node.readonly) return;

      if (force || Config.translateOverrideExisting || !node.value) {
        jobs.push({
          loader,
          locale: node.locale,
          keypath: node.keypath,
          filepath: node.filepath,
          source: sourceLanguage,
        });
      }
    };

    for (const node of nodes) {
      if (!node.type) {
        jobs.push({
          loader,
          locale: node.locale,
          keypath: node.keypath,
          source: sourceLanguage,
        });
      } else if (node.type === "record") {
        pushRecord(node, true);
      } else {
        if (node.readonly) continue;

        Object.values(loader.getShadowLocales(node, targetLocales))
          .filter((record) => record.locale !== sourceLanguage)
          .forEach((record) => pushRecord(record));
      }
    }
    return jobs;
  }

  /** Messages for the same locale, that an engine can translate at once. */
  private static getBatches(jobs: TranslateJob[]) {
    const messages = jobs.map((job) => ({
      job,
      keypath: job.keypath,
      text: this.getValueOfKey(job.loader, job.keypath, job.source),
    }));
    return Object.values(groupBy(messages, ({ job }) => job.locale)).flatMap(
      (group) => splitMessages(group),
    );
  }

  private static async translateBatch(
    queue: TranslationQueue,
    batch: { job: TranslateJob; keypath: string; text: string }[],
  ): Promise<TranslationResult[]> {
    const [{ job } = { job: undefined }] = batch;
    if (!job) return [];

    const { locale, source } = job;
    if (locale === source) {
      const error = new AllyError(ErrorType.translating_same_locale);
      return batch.map(() => ({ error }));
    }

    const jobs = batch.map((message) => message.job);
    Log.info(
      `🌍 Translating ${jobs.map((i) => `"${i.keypath}"`).join(", ")} (${source}->${locale})`,
    );
    const end = this.start(jobs);
    try {
      return await queue.translate(
        batch.map(({ keypath, text }) => ({ keypath, text })),
        source,
        locale,
      );
    } finally {
      end();
    }
  }

  private static async saveTranslations(
    loader: Loader,
    translated: TranslatedJob[],
  ) {
    if (!translated.length) return;

    if (Config.translateSaveAsCandidates) {
      const time = new Date().toISOString();
      await Global.reviews.setTranslationCandidates(
        translated.map(({ job, text }) => ({
          key: job.keypath,
          locale: job.locale,
          translation: { source: job.source, text, time },
        })),
      );
    } else {
      await loader.write(
        translated.map(({ job, text }) => ({
          locale: job.locale,
          value: text,
          filepath: job.filepath,
          keypath: job.keypath,
        })),
      );
    }
  }
}
