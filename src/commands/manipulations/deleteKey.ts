import { window } from "vscode";

import { Analyst } from "@/core/analyst";
import { CurrentFile } from "@/core/currentFile";
import type { LocaleRecord } from "@/core/nodes";
import { i18n } from "@/i18n";
import { Log } from "@/utils/log";
import { LocaleTreeItem } from "@/views/items/localeTreeItem";
import { UsageReportRootItem } from "@/views/items/usageReportRootItem";

export async function deleteRecords(records: LocaleRecord[]) {
  try {
    await CurrentFile.loader.write(
      records
        .filter((record) => !record.shadow)
        .map((record) => ({
          value: undefined,
          keypath: record.keypath,
          filepath: record.filepath,
          locale: record.locale,
          features: record.features,
        })),
      false,
    );
  } catch (err) {
    Log.error(String(err));
  }
}

export async function deleteKey(item: LocaleTreeItem | UsageReportRootItem) {
  const Yes = i18n.t("prompt.button_yes");
  let records: LocaleRecord[] = [];

  if (item instanceof LocaleTreeItem) {
    const { node } = item;
    if (node.type === "tree") return;
    if (node.type === "record") return;

    records = Object.values(node.locales);

    if (
      Yes !==
      (await window.showInformationMessage(
        i18n.t("prompt.delete_key", node.keypath),
        { modal: true },
        Yes,
      ))
    )
      return;
  } else if (item instanceof UsageReportRootItem && item.key === "idle") {
    if (
      Yes !==
      (await window.showInformationMessage(
        i18n.t("prompt.delete_keys_not_in_use", item.keys.length),
        { modal: true },
        Yes,
      ))
    )
      return;

    for (const usage of item.keys) {
      const node = CurrentFile.loader.getNodeByKey(usage.keypath);
      records.push(...Object.values(node?.locales || {}));
    }
  } else {
    return;
  }

  await deleteRecords(records);
  // there is a record for every locale
  const keys = new Set(records.map(({ keypath }) => keypath));

  if (Analyst.hasCache()) {
    setTimeout(() => {
      Analyst.analyzeUsage(false);
    }, 500);
  }

  window.showInformationMessage(i18n.t("prompt.keys_removed", keys.size));
}
