import limax from "limax";
import { nanoid } from "nanoid";
import { basename, extname } from "path";
import type { TextDocument } from "vscode";
import { window } from "vscode";

import { changeCase } from "@/utils/changeCase";

import { Config } from "./config";
import { CurrentFile } from "./currentFile";
import { Global } from "./global";
import type { ExtractInfo } from "./types";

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

export async function extractHardStrings(
  document: TextDocument,
  extracts: ExtractInfo[],
  saveFile = false,
) {
  if (!extracts.length) return;

  const editor = await window.showTextDocument(document);
  const filepath = document.uri.fsPath;
  const sourceLanguage = Config.sourceLanguage;

  extracts.sort((a, b) => b.range.start.compareTo(a.range.start));

  // replace
  await editor.edit((editBuilder) => {
    for (const extract of extracts) {
      editBuilder.replace(extract.range, extract.replaceTo);
    }
  });

  // save keys
  await CurrentFile.loader.write(
    extracts.flatMap(({ keypath, message, locale }) =>
      keypath === undefined || message === undefined
        ? []
        : [
            {
              textFromPath: filepath,
              keypath,
              value: message,
              locale: locale || sourceLanguage,
            },
          ],
    ),
  );

  if (saveFile) await document.save();

  CurrentFile.invalidate();
}
