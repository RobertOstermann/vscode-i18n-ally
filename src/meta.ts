export const EXT_NAMESPACE = "i18n-ally";
export const EXT_ID = "RobertOstermann.i18n-ally-ostermann";
export const EXT_NAME = "i18n Ally";
export const EXT_EDITOR_ID = "i18n-ally-editor";
export const EXT_REVIEW_ID = "i18n-ally-review";

export const EXT_LEGACY_NAMESPACE = "vue-i18n-ally";

export const KEY_REG_DEFAULT = "[\\w\\d\\. \\-\\[\\]\\/:]*?";
export const KEY_REG_ALL = ".*?";

export const QUOTE_SYMBOLS = "'\"`";

export const THROTTLE_DELAY = 800;
export const FILEWATCHER_TIMEOUT = 100;

export const linkKeyMatcher =
  /(?:@(?:\.[a-z]+)?:(?:[\w\-_|.]+|\([\w\-_|.]+\)))/g;
export const linkKeyPrefixMatcher = /^@(?:\.([a-z]+))?:/;
export const linkedKeyModifiers: Record<string, (str: string) => string> = {
  upper: (str) => str.toLocaleUpperCase(),
  lower: (str) => str.toLocaleLowerCase(),
};

export const DEFAULT_LOCALE_COUNTRY_MAP: Record<string, string> = {
  en: "us",
  zh: "cn",
  de: "de",
  fr: "fr",
  ja: "ja",
  es: "es",
  vi: "vn",
  lb: "lu",
};
