import fs from "fs";
import type { TextDocument } from "vscode";
import { commands, Uri, window, workspace } from "vscode";

import { Config } from "@/core/config";
import { extractHardStrings, generateKeyFromText } from "@/core/extract";
import { Global } from "@/core/global";
import { detectHardStrings } from "@/core/hardStrings";
import { detectionResultToExtraction } from "@/editor/extract";
import { parseHardString } from "@/extraction/parseHardString";
import type { ExtensionModule } from "@/modules";
import { gitignoredGlob } from "@/utils/glob";
import { Log } from "@/utils/log";
import { notEmpty } from "@/utils/utils";

import { Commands } from "./commands";

export async function batchHardStringExtraction(...args: any[]) {
  const documents: (TextDocument | undefined)[] = [];

  // call from file explorer context
  if (args.length >= 2 && Array.isArray(args[1])) {
    const map = new Map<string, Uri>();

    for (const uri of args[1]) {
      // folder, scan glob
      if (fs.lstatSync(uri.fsPath).isDirectory()) {
        const files = await gitignoredGlob("**/*.*", uri.fsPath);

        files.forEach((f) => {
          if (!map.has(f)) map.set(f, Uri.file(f));
        });
      }
      // file, append to the map
      else {
        map.set(uri.fsPath, uri);
      }
    }

    const files = [...map.values()];

    documents.push(
      ...(await Promise.all(files.map((i) => workspace.openTextDocument(i)))),
    );
  }
  // call from command palette
  else {
    documents.push(window.activeTextEditor?.document);
  }

  Log.info("📤 Bulk extracting");
  Log.info(documents.map((i) => `  ${i?.uri.fsPath}`).join("\n"));

  for (const document of documents) {
    if (!document) continue;

    try {
      const result = await detectHardStrings(document, false);
      Log.info(`📤 Extracting [${result?.length || 0}] ${document.uri.fsPath}`);
      if (!result) continue;

      const usedKeys: string[] = [];

      await extractHardStrings(
        document,
        result
          .map((i) => {
            const options = detectionResultToExtraction(i, document);

            if (options.rawText && !options.text) {
              const result = parseHardString(
                options.rawText,
                options.document.languageId,
                options.isDynamic,
              );
              options.text = result?.text || "";
              options.args = result?.args;
            }

            const { rawText, text, range, args } = options;
            const filepath = document.uri.fsPath;
            const keypath = generateKeyFromText(
              rawText || text,
              filepath,
              true,
              usedKeys,
            );
            const templates = Global.interpretRefactorTemplates(
              keypath,
              args,
              document,
              i,
            ).filter(Boolean);

            const [replaceTo] = templates;
            if (!replaceTo) {
              Log.warn(
                `No refactor template found for "${keypath}" in "${filepath}"`,
              );
              return undefined;
            }

            usedKeys.push(keypath);

            return {
              range,
              replaceTo,
              keypath,
              message: text,
              locale: Config.displayLanguage,
            };
          })
          .filter(notEmpty),
        true,
      );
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
