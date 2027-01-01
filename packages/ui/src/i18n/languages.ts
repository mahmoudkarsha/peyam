/** The languages of the apps. A new one needs an entry here, and a file in `src/locales/` of this package and of each app. */
export const LANGUAGES = {
  ku: { nativeName: "Kurdî", direction: "ltr" },
  ar: { nativeName: "العربية", direction: "rtl" },
  tr: { nativeName: "Türkçe", direction: "ltr" },
  en: { nativeName: "English", direction: "ltr" },
} as const;

/** One of the languages of the apps. `ku` is Kurmanji in Latin letters. */
export type Language = keyof typeof LANGUAGES;

/** Every language, in the order of the menus. */
export const LANGUAGE_CODES: readonly Language[] = ["ku", "ar", "tr", "en"];

const FALLBACK: Language = "en";
const STORAGE_KEY = "language";

/** Whether the apps have this language. */
export function isLanguage(value: string): value is Language {
  return Object.hasOwn(LANGUAGES, value);
}

/** The language of a text such as `i18next.language`, or English. */
export function toLanguage(value: string | undefined): Language {
  return value !== undefined && isLanguage(value) ? value : FALLBACK;
}

/** The one that was chosen here before, else the first of the browser's that the apps have, else English (REACT-I18N-03a). */
export function wantedLanguage(): Language {
  const wanted = [savedLanguage(), ...navigator.languages]
    .map((language) => language?.slice(0, 2).toLowerCase() ?? "")
    .find(isLanguage);
  return wanted ?? FALLBACK;
}

function savedLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // the browser blocks storage
  }
}

/** Whether somebody chose a language in this browser. Then it stays, whatever their account says. */
export function hasChosenLanguage(): boolean {
  return isLanguage(savedLanguage() ?? "");
}

/** Keeps the choice for the next visit in this browser. */
export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // The browser blocks storage: the choice counts until the page is closed.
  }
}

/** Tells the browser and screen readers the language, and from which side it is read (REACT-A11Y-04e). */
export function showLanguage(language: Language): void {
  document.documentElement.lang = language;
  document.documentElement.dir = LANGUAGES[language].direction;
}
