/** Puts values into the `{0}` placeholders of a message. */
export const formatMessage = (
  message: string,
  args: (string | number)[] = [],
) =>
  message.replace(/{(\d+)}/g, (match, index: string) =>
    String(args[Number(index)] ?? match),
  );

/** The name of a locale in the language of VS Code, `German` for `de`. */
export const getLocaleName = (locale: string, language: string) => {
  try {
    const name = new Intl.DisplayNames([language || "en"], {
      type: "language",
      fallback: "none",
    }).of(locale.replaceAll("_", "-"));
    return name === locale ? undefined : name;
  } catch {
    // projects can use names that are not a language
    return undefined;
  }
};

const UNITS = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
] as const;

/** How long ago something was, like `2 days ago`. */
export const formatTimeAgo = (time: string, language: string, now: number) => {
  const seconds = (Date.parse(time) - now) / 1000;
  if (Number.isNaN(seconds)) return "";

  const format = new Intl.RelativeTimeFormat(language || "en", {
    numeric: "auto",
  });
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size)
      return format.format(Math.round(seconds / size), unit);
  }
  return format.format(0, "second");
};
