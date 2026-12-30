import { describe, expect, it } from "vitest";

import { readSfcI18nBlocks, writeSfcI18nBlocks } from "@/utils/sfcI18n";

const component = `<template><p>{{ $t("a") }}</p></template>

<i18n>
{
  "en": {
    "a": "b"
  }
}
</i18n>

<i18n locale="ja" lang="yaml">
a: c
</i18n>

<style>p {}</style>
`;

describe("sfcI18n", () => {
  it("reads the messages by locale", () => {
    expect(readSfcI18nBlocks(component).map((i) => i.messages)).toEqual([
      { en: { a: "b" } },
      { ja: { a: "c" } },
    ]);
  });

  it("only changes the blocks", () => {
    const blocks = readSfcI18nBlocks(component);
    expect(writeSfcI18nBlocks(component, blocks)).toBe(component);

    blocks[1]!.messages.ja.a = "d";
    expect(writeSfcI18nBlocks(component, blocks)).toBe(
      component.replace("a: c", "a: d"),
    );
  });
});
