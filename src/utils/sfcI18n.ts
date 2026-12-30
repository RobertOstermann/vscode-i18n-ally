import { parse } from "@vue/compiler-sfc";
import * as YAML from "js-yaml";
import JSON5 from "json5";

/** A `<i18n>` custom block of a Vue single file component. */
export interface SfcI18nBlock {
  lang: string;
  /** The `locale` attribute, when the block only holds a single locale. */
  locale?: string;
  /** Messages by locale, whether or not the block has a `locale` attribute. */
  messages: Record<string, any>;
}

function getI18nBlocks(source: string) {
  return parse(source, { sourceMap: false, templateParseOptions: {} })
    .descriptor.customBlocks.filter((block) => block.type === "i18n")
    .sort((a, b) => a.loc.start.offset - b.loc.start.offset);
}

function parseContent(content: string, lang: string): any {
  switch (lang) {
    case "yaml":
    case "yml":
      return YAML.load(content);
    case "json5":
      return JSON5.parse(content);
    default:
      return JSON.parse(content);
  }
}

function stringifyContent(content: any, lang: string) {
  let result: string;
  switch (lang) {
    case "yaml":
    case "yml":
      result = YAML.dump(content, { indent: 2 });
      break;
    case "json5":
      result = JSON5.stringify(content, null, 2);
      break;
    default:
      result = JSON.stringify(content, null, 2);
  }
  return result.endsWith("\n") ? result : `${result}\n`;
}

/** Read the messages of every `<i18n>` block of a component. */
export function readSfcI18nBlocks(source: string): SfcI18nBlock[] {
  return getI18nBlocks(source).map(({ content, lang, attrs }) => {
    const { locale } = attrs;
    const blockLang = lang || "json";
    const messages = parseContent(content, blockLang);

    return typeof locale === "string" && locale
      ? { lang: blockLang, locale, messages: { [locale]: messages } }
      : { lang: blockLang, messages: { ...messages } };
  });
}

/**
 * Replace the content of the `<i18n>` blocks of a component, leaving everything
 * else untouched. `blocks` are the ones returned by `readSfcI18nBlocks`.
 */
export function writeSfcI18nBlocks(source: string, blocks: SfcI18nBlock[]) {
  let output = "";
  let offset = 0;

  for (const [index, { loc, lang, attrs }] of getI18nBlocks(source).entries()) {
    const block = blocks[index];
    // the component changed since the blocks were read, keep its content
    if (
      !block ||
      block.lang !== (lang || "json") ||
      (block.locale ?? "") !== (attrs.locale ?? "")
    )
      continue;

    const messages = block.locale
      ? block.messages[block.locale]
      : block.messages;
    output += source.slice(offset, loc.start.offset);
    output += `\n${stringifyContent(messages, block.lang)}`;
    offset = loc.end.offset;
  }

  return output + source.slice(offset);
}
