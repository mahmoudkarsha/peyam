import { useTranslation } from "react-i18next";
import { type Language, saveLanguage, toLanguage } from "./languages.ts";

/** The language that is shown now, and the way to another one, which this browser remembers. */
export function useLanguage(): [Language, (language: Language) => void] {
  const { i18n } = useTranslation();
  const change = (language: Language) => {
    saveLanguage(language);
    void i18n.changeLanguage(language);
  };
  return [toLanguage(i18n.language), change];
}
