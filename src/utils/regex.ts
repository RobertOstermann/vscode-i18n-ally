import { sortBy } from "lodash";

import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import type { KeyInDocument, RewriteKeyContext } from "@/core/types";
import type { ScopeRange } from "@/frameworks/base";
import { i18n } from "@/i18n";
import { QUOTE_SYMBOLS } from "@/meta";

import { Log } from "./log";
import { notEmpty } from "./utils";

/** Whether the text at an offset directly follows a quote. */
export function isQuoted(text: string, start: number) {
  return start > 0 && QUOTE_SYMBOLS.includes(text.charAt(start - 1));
}

export function handleRegexMatch(
  text: string,
  match: RegExpExecArray,
  dotEnding = false,
  rewriteContext?: RewriteKeyContext,
  scopes: ScopeRange[] = [],
  namespaceDelimiters = [":", "/"],
  defaultNamespace?: string,
  starts: number[] = [],
): KeyInDocument | undefined {
  const matchString = match[0];
  const matchedKey = match[1];
  if (!matchedKey) return;

  let key = matchedKey;
  const start = match.index + matchString.lastIndexOf(key);
  const end = start + key.length;
  const scope = scopes.find((s) => s.start <= start && s.end >= end);
  const quoted = isQuoted(text, start);

  const namespace = scope?.namespace || defaultNamespace;

  // prevent duplicated detection when multiple frameworks enables at the same time.
  if (starts.includes(start)) return;

  starts.push(start);

  // prefix the namespace
  const hasExplicitNamespace = namespaceDelimiters.some((delimiter) =>
    matchedKey.includes(delimiter),
  );

  if (!hasExplicitNamespace && namespace) key = `${namespace}.${key}`;

  if (dotEnding || !key.endsWith(".")) {
    key = CurrentFile.loader.rewriteKeys(key, "reference", {
      ...rewriteContext,
      namespace,
    });
    return {
      key,
      start,
      end,
      quoted,
    };
  }
}

export function regexFindKeys(
  text: string,
  regs: RegExp[],
  dotEnding = false,
  rewriteContext?: RewriteKeyContext,
  scopes: ScopeRange[] = [],
  namespaceDelimiters?: string[],
): KeyInDocument[] {
  if (Config.disablePathParsing) dotEnding = true;

  const defaultNamespace = Config.defaultNamespace;
  const keys: KeyInDocument[] = [];
  const starts: number[] = [];

  for (const reg of regs) {
    let match: RegExpExecArray | null;
    reg.lastIndex = 0;

    while ((match = reg.exec(text))) {
      const key = handleRegexMatch(
        text,
        match,
        dotEnding,
        rewriteContext,
        scopes,
        namespaceDelimiters,
        defaultNamespace,
        starts,
      );
      if (key) keys.push(key);
    }
  }

  return sortBy(keys, (i) => i.start);
}

export function normalizeUsageMatchRegex(reg: (string | RegExp)[]): RegExp[] {
  return reg
    .map((i) => {
      if (typeof i === "string") {
        try {
          const interpolated = i.replace(/{key}/g, Config.regexKey);
          return new RegExp(interpolated, "gm");
        } catch (e) {
          Log.error(i18n.t("prompt.error_on_parse_custom_regex", i), true);
          Log.error(e, false);
          return undefined;
        }
      }
      return i;
    })
    .filter(notEmpty);
}
