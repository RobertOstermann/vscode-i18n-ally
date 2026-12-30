import type { TextDocument } from "vscode";
import { window } from "vscode";

import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import type { DetectionResult } from "@/core/types";
import { i18n } from "@/i18n";

export async function promptKeys(
  text: string,
  locale = Config.displayLanguage,
) {
  const result = await window.showQuickPick(
    CurrentFile.loader.keys.map((key) => ({
      label: key,
      description: CurrentFile.loader.getValueByKey(key, locale, 30),
    })),
    {
      matchOnDescription: true,
      placeHolder: text,
    },
  );
  return result?.label;
}

export async function promptTemplates(
  keypath: string,
  args?: string[],
  doc?: TextDocument,
  detection?: DetectionResult,
) {
  const replacer = await window.showQuickPick(
    Global.interpretRefactorTemplates(keypath, args, doc, detection),
    {
      placeHolder: i18n.t("prompt.replace_text_as"),
    },
  );
  return replacer;
}
