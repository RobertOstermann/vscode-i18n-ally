import { relative } from "path";
import { window } from "vscode";

import { trimDetection } from "@/extraction/utils";
import { i18n } from "@/i18n";
import { notEmpty } from "@/utils/utils";

import { Config } from "./config";
import { Global } from "./global";
import type { DetectionResult } from "./types";

/** Detect the hard strings of a document, without the ones the user ignored. */
export async function detectHardStrings(
  document = window.activeTextEditor?.document,
  warn = true,
) {
  if (!document) return;

  const frameworks = Global.getExtractionFrameworksByLang(document.languageId);

  if (!frameworks.length) {
    if (warn)
      window.showWarningMessage(
        i18n.t("refactor.extracting_not_support_for_lang", document.languageId),
      );
    return;
  }

  const ignored = Config.extractIgnored;
  const ignoredByFiles =
    Config.extractIgnoredByFiles[relative(Config.root, document.uri.fsPath)] ||
    [];

  return frameworks
    .flatMap((framework) => framework.detectHardStrings(document) || [])
    .map(trimDetection)
    .filter(notEmpty)
    .map((detection): DetectionResult => ({ ...detection, document }))
    .filter(
      ({ text }) => !ignored.includes(text) && !ignoredByFiles.includes(text),
    );
}
