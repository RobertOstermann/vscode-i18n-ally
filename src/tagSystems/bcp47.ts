import * as bcp47 from "bcp-47";

import { Config } from "@/core/config";

import { BaseTagSystem } from "./base";

// https://tools.ietf.org/html/bcp47
export class BCP47 extends BaseTagSystem {
  normalize(locale?: string, fallback = "en", strict = false) {
    if (!locale) return fallback;

    return (
      bcp47.stringify(
        bcp47.parse(locale, { normalize: strict, forgiving: !strict }),
      ) || fallback
    );
  }

  toBCP47(locale: string) {
    return (
      bcp47.stringify(
        bcp47.parse(locale, { normalize: true, forgiving: false }),
      ) || undefined
    );
  }

  toFlagname(locale: string) {
    const parsed = bcp47.parse(locale, { normalize: true, forgiving: true });
    if (!parsed.language) return "";
    const { region, language } = parsed;
    return (
      region ||
      Config.localeCountryMap[language] ||
      language
    ).toLowerCase();
  }

  lookup(locale: string) {
    locale = this.normalize(locale);
    const [canonical] = Intl.getCanonicalLocales(locale);
    return Intl.Collator.supportedLocalesOf(canonical, {
      localeMatcher: "lookup",
    })[0];
  }
}
