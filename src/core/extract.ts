import limax from "limax";
import { nanoid } from "nanoid";
import { basename, extname } from "path";
import type { TextDocument } from "vscode";
import { window } from "vscode";

import { changeCase } from "@/utils/changeCase";

import { Config } from "./config";
import { CurrentFile } from "./currentFile";
import { Global } from "./global";
import type { ExtractInfo, PendingWrite } from "./types";

export function generateKeyFromText(
  text: string,
  filepath?: string,
  reuseExisting = false,
  usedKeys: string[] = [],
): string {
  let key: string | undefined;

  // already existed, reuse the key
  // mostly for auto extraction
  if (reuseExisting) {
    key = Global.loader?.searchKeyForTranslations(text);
    if (key) return key;
  }

  // generate the key
  const keygenStrategy = Config.keygenStrategy;
  if (keygenStrategy === "random") {
    key = nanoid();
  } else if (keygenStrategy === "empty") {
    key = "";
  } else if (keygenStrategy === "source") {
    key = text;
  } else {
    text = text.replace(/\$/g, "");
    key = limax(text, {
      separator: Config.preferredDelimiter,
      tone: false,
    }).slice(0, Config.extractKeyMaxLength);
  }

  const keyPrefix = Config.keyPrefix;
  if (keyPrefix && keygenStrategy !== "empty" && keygenStrategy !== "source")
    key = keyPrefix + key;

  if (filepath && key.includes("fileName")) {
    key = key
      .replace("{fileName}", basename(filepath))
      .replace("{fileNameWithoutExt}", basename(filepath, extname(filepath)));
  }

  key = changeCase(key, Config.keygenStyle).trim();

  // some symbol can't convert to alphabet correctly, apply a default key to it
  if (!key) key = "key";

  // suffix with a auto increment number if same key
  if (usedKeys.includes(key) || CurrentFile.loader.getNodeByKey(key)) {
    const originalKey = key;
    let num = 0;

    do {
      key = `${originalKey}${Config.preferredDelimiter}${num}`;
      num += 1;
    } while (usedKeys.includes(key) || CurrentFile.loader.getNodeByKey(key));
  }

  return key;
}

/**
 * Moves texts from the code to the locale files.
 *
 * @param picked The locale files that the user picked, to ask only once
 *
 * @returns `false` when the user cancels, then nothing is changed
 */
export async function extractHardStrings(
  document: TextDocument,
  extracts: ExtractInfo[],
  saveFile = false,
  picked = new Map<string, string>(),
) {
  if (!extracts.length) return true;

  // before the code changes, or else a text gets lost when the user cancels
  const writes: PendingWrite[] = [];
  for (const { keypath, message, locale } of extracts) {
    if (keypath === undefined || message === undefined) continue;
    const write = await CurrentFile.loader.prepareWrite(
      {
        textFromPath: document.uri.fsPath,
        keypath,
        value: message,
        locale: locale || Config.sourceLanguage,
      },
      picked,
    );
    if (!write) return false;
    writes.push(write);
  }

  const editor = await window.showTextDocument(document);
  const isReplaced = await editor.edit((editBuilder) => {
    for (const extract of extracts)
      editBuilder.replace(extract.range, extract.replaceTo);
  });
  if (!isReplaced) throw new Error(`Cannot change ${document.fileName}`);

  await CurrentFile.loader.write(writes);

  if (saveFile) await document.save();

  CurrentFile.invalidate();
  return true;
}
