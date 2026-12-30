import fs from "fs";
import type { TextDocument } from "vscode";
import { commands, Uri, window, workspace } from "vscode";

import { Config } from "@/core/config";
import { extractHardStrings, generateKeyFromText } from "@/core/extract";
import { Global } from "@/core/global";
import { detectHardStrings } from "@/core/hardStrings";
import type { DetectionResult, ExtractInfo } from "@/core/types";
import { detectionResultToExtraction } from "@/editor/extract";
import { parseHardString } from "@/extraction/parseHardString";
import { i18n } from "@/i18n";
import type { ExtensionModule } from "@/modules";
import { gitignoredGlob } from "@/utils/glob";
import { Log } from "@/utils/log";

import { Commands } from "./commands";

interface FoundStrings {
  document: TextDocument;
  detections: DetectionResult[];
}

/** The files of the selection in the explorer, or else the open file. */
async function getDocuments(selected: unknown): Promise<TextDocument[]> {
  // call from command palette
  if (!Array.isArray(selected))
    return window.activeTextEditor ? [window.activeTextEditor.document] : [];

  // call from file explorer context
  const files = new Set<string>();
  for (const { fsPath } of selected as Uri[]) {
    if (fs.lstatSync(fsPath).isDirectory())
      (await gitignoredGlob("**/*.*", fsPath)).forEach((i) => files.add(i));
    else files.add(fsPath);
  }

  const documents = await Promise.allSettled(
    Array.from(files, (file) => workspace.openTextDocument(Uri.file(file))),
  );
  // files that are no text, like pictures, do not open
  return documents.flatMap((i) => (i.status === "fulfilled" ? [i.value] : []));
}

function getExtracts(document: TextDocument, detections: DetectionResult[]) {
  const filepath = document.uri.fsPath;
  const usedKeys: string[] = [];

  return detections.flatMap((detection): ExtractInfo[] => {
    const options = detectionResultToExtraction(detection, document);
    const { isDynamic, range, rawText = "" } = options;
    const parsed = parseHardString(rawText, document.languageId, isDynamic);
    const text = parsed?.text || "";

    const keypath = generateKeyFromText(
      rawText || text,
      filepath,
      true,
      usedKeys,
    );
    const [replaceTo] = Global.interpretRefactorTemplates(
      keypath,
      parsed?.args,
      document,
      detection,
    ).filter(Boolean);
    if (!replaceTo) {
      Log.warn(`No refactor template found for "${keypath}" in "${filepath}"`);
      return [];
    }

    usedKeys.push(keypath);
    const locale = Config.sourceLanguage;
    return [{ range, replaceTo, keypath, message: text, locale }];
  });
}

/** Lists all strings, and returns the ones that the user keeps selected. */
async function pickDetections(found: FoundStrings[]) {
  const items = found.flatMap(({ document, detections }) =>
    detections.map((detection) => ({
      label: detection.text.trim().replace(/\s+/g, " "),
      description: `${workspace.asRelativePath(document.uri)}:${document.positionAt(detection.start).line + 1}`,
      picked: true,
      detection,
    })),
  );
  const picked = await window.showQuickPick(items, {
    title: i18n.t("prompt.extract_hard_strings_title", Config.sourceLanguage),
    placeHolder: i18n.t("prompt.extract_hard_strings_select"),
    canPickMany: true,
    ignoreFocusOut: true,
    matchOnDescription: true,
  });
  if (!picked) return undefined;

  const selected = new Set(picked.map(({ detection }) => detection));
  return found
    .map(({ document, detections }) => ({
      document,
      detections: detections.filter((i) => selected.has(i)),
    }))
    .filter(({ detections }) => detections.length);
}

export async function batchHardStringExtraction(
  _clicked?: unknown,
  selected?: unknown,
) {
  if (Config.readonly) {
    Log.warn(i18n.t("errors.write_in_readonly_mode"), true);
    return;
  }

  const documents = await getDocuments(selected);
  const isOpenFile = !Array.isArray(selected);
  const found: FoundStrings[] = [];
  for (const document of documents) {
    try {
      const detections = await detectHardStrings(document, isOpenFile);
      // it warned that the language is not supported
      if (!detections && isOpenFile) return;
      if (detections?.length) found.push({ document, detections });
    } catch (e) {
      Log.error(`Failed to extract ${document.fileName}`);
      Log.error(e, false);
    }
  }

  if (!found.length) {
    window.showInformationMessage(i18n.t("prompt.no_hard_strings"));
    return;
  }

  const selection = await pickDetections(found);
  if (!selection?.length) return;

  const picked = new Map<string, string>();
  for (const { document, detections } of selection) {
    try {
      Log.info(`📤 Extracting [${detections.length}] ${document.uri.fsPath}`);
      const extracts = getExtracts(document, detections);
      if (!(await extractHardStrings(document, extracts, true, picked))) {
        window.showWarningMessage(i18n.t("prompt.extraction_canceled"));
        return;
      }
    } catch (e) {
      Log.error(`Failed to extract ${document.fileName}`);
      Log.error(e, false);
    }
  }
}

export const extractStringBulkModule: ExtensionModule = () => {
  return [
    commands.registerCommand(
      Commands.extract_hard_strings_batch,
      batchHardStringExtraction,
    ),
  ];
};
