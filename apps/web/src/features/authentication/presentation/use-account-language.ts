import {
  hasChosenLanguage,
  toLanguage,
} from "@newstarters/talk-ui/i18n/languages";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { User } from "../domain/user";

/** After the login, the app takes the language of the account, unless somebody chose one in this browser. */
export function useAccountLanguage(user: User | null | undefined): void {
  const { i18n } = useTranslation();
  const language = user?.language;
  useEffect(() => {
    if (language === undefined || hasChosenLanguage()) return;
    if (toLanguage(i18n.language) !== language)
      void i18n.changeLanguage(language);
  }, [language, i18n]);
}
