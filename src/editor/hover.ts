import { MarkdownString } from "vscode";

import { Commands } from "@/commands/commands";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import type { LocaleRecord } from "@/core/nodes";
import { i18n } from "@/i18n";
import { NodeHelper } from "@/utils/nodeHelper";
import { decorateLocale } from "@/utils/unicodeDecorator";
import { escapeMarkdown } from "@/utils/utils";

const emptyButton = "⠀⠀";

function makeMarkdownCommand(command: Commands, args: any): string {
  return `command:${command}?${encodeURIComponent(JSON.stringify(args))}`;
}

function formatValue(text: string) {
  return escapeMarkdown(text.replace(/\s+/g, " "));
}

function getAvailableCommands(record: LocaleRecord, keyIndex?: number) {
  const commands: (string | { text: string; icon: string; command: string })[] =
    [];

  const { keypath, locale } = record;

  if (Config.reviewEnabled) {
    commands.push({
      text: i18n.t("command.open_review"),
      icon: "💬", // '$(comment-discussion)' // AWAIT_VSCODE_FIX
      command: makeMarkdownCommand(Commands.open_in_editor, {
        keypath,
        locale,
        keyIndex,
      }),
    });
  }

  if (NodeHelper.isTranslatable(record)) {
    commands.push({
      text: i18n.t("command.translate_key"),
      icon: "🌏", // '$(globe)' // AWAIT_VSCODE_FIX
      command: makeMarkdownCommand(Commands.translate_key, {
        keypath,
        locale,
      }),
    });
  }

  if (NodeHelper.isEditable(record)) {
    commands.push({
      text: i18n.t("command.edit_key"),
      icon: "✏️", // '$(edit)' // AWAIT_VSCODE_FIX
      command: Config.preferEditor
        ? makeMarkdownCommand(Commands.open_in_editor, {
            keypath,
            locale,
            keyIndex,
          })
        : makeMarkdownCommand(Commands.edit_key, { keypath, locale }),
    });
  } else {
    commands.push(emptyButton);
  }

  if (NodeHelper.isOpenable(record)) {
    commands.push({
      text: i18n.t("command.open_key"),
      icon: "↗️", // '$(link-external)' // AWAIT_VSCODE_FIX
      command: makeMarkdownCommand(Commands.open_key, { keypath, locale }),
    });
  } else {
    commands.push(emptyButton);
  }

  return commands;
}

export function createTable(
  visibleLocales: string[],
  records: Record<string, LocaleRecord>,
  maxLength = 0,
  keyIndex?: number,
) {
  const transTable = visibleLocales
    .flatMap((locale) => {
      const record = records[locale];
      if (!record) return [];

      const row = {
        locale: decorateLocale(locale),
        value: formatValue(
          CurrentFile.loader.getValueByKey(record.keypath, locale, maxLength) ||
            "-",
        ),
        commands: "",
      };
      const commands = getAvailableCommands(record, keyIndex);
      row.commands = commands
        .map((c) =>
          typeof c === "string" ? c : `[${c.icon}](${c.command} "${c.text}")`,
        )
        .join(" ");
      return [row];
    })
    .map(
      (item) => `| | **${item.locale}** | | ${item.value} | ${item.commands} |`,
    )
    .join("\n");

  if (!transTable) return "";

  return `| | | | | |\n|---|---:|---|---|---:|\n${transTable}\n| | | | | |`;
}

export function createHover(
  keypath: string,
  maxLength = 0,
  mainLocale?: string,
  keyIndex?: number,
) {
  const loader = CurrentFile.loader;
  const records = loader.getTranslationsByKey(keypath);
  if (!Object.keys(records).length) return undefined;

  mainLocale = mainLocale || Config.displayLanguage;

  const locales = Global.visibleLocales.filter((i) => i !== mainLocale);
  const table = createTable(
    [mainLocale, ...locales],
    records,
    maxLength,
    keyIndex,
  );

  const markdownText = new MarkdownString(table, true);
  markdownText.isTrusted = true;

  return markdownText;
}
