import { commands, env, Uri, window } from "vscode";

import { i18n } from "@/i18n";
import { links } from "@/links";
import type { ExtensionModule } from "@/modules";

import { Commands } from "./commands";

export const helpModule: ExtensionModule = () => {
  return [
    commands.registerCommand(Commands.open_url, async (url: string) => {
      await env.openExternal(Uri.parse(url));
    }),

    commands.registerCommand(Commands.open_docs_hard_string, async () => {
      await env.openExternal(Uri.parse(links.hardStrings));
    }),

    commands.registerCommand(Commands.support, async () => {
      const options = [
        {
          text: i18n.t("prompt.star_on_github"),
          url: links.github,
        },
      ];
      const result = await window.showInformationMessage(
        i18n.t("prompt.support"),
        ...options.map((i) => i.text),
      );
      const selected = options.find((i) => i.text === result);
      if (selected) await env.openExternal(Uri.parse(selected.url));
    }),
  ];
};
