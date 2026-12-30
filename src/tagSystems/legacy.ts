import { BaseTagSystem } from "./base";

// https://tc39.es/ecma402/#sec-intl.getcanonicallocales
// LegacyTagSystem used before v2.x
export class LegacyTagSystem extends BaseTagSystem {
  normalize(locale?: string, fallback = "en", strict = false) {
    if (!locale) return fallback;

    try {
      locale = locale.replace(/_/g, "-");
      if (locale.split("-")[0]?.length !== 2) return fallback;
      const [canonical] = Intl.getCanonicalLocales(locale);
      const normalized = strict
        ? Intl.Collator.supportedLocalesOf(canonical, {
            localeMatcher: "lookup",
          })[0]
        : canonical;
      return normalized ?? fallback;
    } catch {
      return fallback;
    }
  }

  toFlagname(locale: string) {
    return locale.toLowerCase().split("-", 2).at(-1);
  }
}
