import i18next, { type ResourceLanguage } from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "../locales/ar.json" with { type: "json" };
import en from "../locales/en.json" with { type: "json" };
import ku from "../locales/ku.json" with { type: "json" };
import tr from "../locales/tr.json" with { type: "json" };
import { isolate, platformNameInText } from "./isolate.ts";
import {
  LANGUAGE_CODES,
  showLanguage,
  toLanguage,
  type Language,
  wantedLanguage,
} from "./languages.ts";

/** The texts of the components in this package. An app adds this type to its own, so that TypeScript knows every key. */
export type UiTexts = typeof en;

// A text that is missing in one of the languages doesn't compile (REACT-I18N-03).
const uiTexts = { ku, ar, tr, en } satisfies Record<Language, UiTexts>;

/** The texts of one language: sections with keys, which may hold sections again. */
export type Texts = ResourceLanguage;

/** What {@link startI18n} needs. */
export interface I18nSettings {
  /** The app's own texts. */
  texts: Record<Language, Texts>;
  /** What the platform is called, for `{{- platformName}}` in every text. */
  platformName: string;
}

/** Starts the translations with the wanted language, before anything is drawn. */
export function startI18n({ texts, platformName }: I18nSettings): void {
  const resources = Object.fromEntries(
    LANGUAGE_CODES.map((language) => [
      language,
      { translation: mergeTexts(uiTexts[language], texts[language]) },
    ]),
  );
  i18next.on("languageChanged", (language) => {
    showLanguage(toLanguage(language));
  });
  void i18next.use(initReactI18next).init({
    resources,
    lng: wantedLanguage(),
    fallbackLng: "en",
    initAsync: false, // the texts are here already, so the first page has them at once
    interpolation: {
      // React makes values harmless. What happens here instead is that names keep their direction.
      escape: isolate,
      defaultVariables: { platformName: platformNameInText(platformName) },
    },
  });
}

/** Puts the sections of two files together. An app may write a text of this package anew. */
export function mergeTexts(first: Texts, second: Texts): Texts {
  const merged: Texts = { ...first };
  for (const [key, value] of Object.entries(second)) {
    const before = merged[key] as unknown;
    merged[key] =
      isSection(before) && isSection(value) ? mergeTexts(before, value) : value;
  }
  return merged;
}

function isSection(value: unknown): value is Texts {
  return typeof value === "object" && value !== null;
}
