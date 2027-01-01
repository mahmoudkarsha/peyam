/** The languages that people can choose, as the contract and `users.locale` name them. */
export const LOCALES = ["ku", "ar", "tr", "en"] as const;
/** One of them. */
export type Locale = (typeof LOCALES)[number];
/** For somebody of whom nobody knows the language. */
export const DEFAULT_LOCALE: Locale = "en";

/** What browsers and phones call Kurmanji, which is our `ku`. */
const OTHER_NAMES: Readonly<Partial<Record<string, Locale>>> = { kmr: "ku" };

/** Whether it is a language that we have. */
export function isLocale(value: unknown): value is Locale {
  return (LOCALES as readonly unknown[]).includes(value);
}

/** The language that a request asks for in `Accept-Language`, as far as we have it: `tr-TR,tr;q=0.9` is `tr`. */
export function localeOfHeader(header: string | null | undefined): Locale {
  const wanted = (header ?? "")
    .split(",")
    .map((entry) => {
      const [tag = "", ...parts] = entry.trim().toLowerCase().split(";");
      const quality = parts.find((part) => part.trim().startsWith("q="));
      const weight = Number(quality?.trim().slice(2) ?? 1);
      return { language: tag.split("-", 1)[0] ?? "", weight };
    })
    .filter(({ weight }) => weight > 0)
    // Sorting keeps the order of those that weigh the same.
    .sort((a, b) => b.weight - a.weight);
  for (const { language } of wanted) {
    const locale = OTHER_NAMES[language] ?? language;
    if (isLocale(locale)) return locale;
  }
  return DEFAULT_LOCALE;
}
