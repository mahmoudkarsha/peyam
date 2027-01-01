import { LanguagesIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "../primitives/dropdown-menu";
import { LANGUAGES } from "../i18n/languages.ts";
import { useLanguage } from "../i18n/use-language.ts";
import { LanguageRadioItems } from "./language-radio-items";

/** The choice of the language on the pages before the login. */
export function LanguageMenu() {
  const { t } = useTranslation();
  const [language] = useLanguage();
  const { nativeName } = LANGUAGES[language];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" />}
        aria-label={`${t("language.change")}: ${nativeName}`}
      >
        <LanguagesIcon data-icon="inline-start" aria-hidden />
        <span lang={language}>{nativeName}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        <LanguageRadioItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
