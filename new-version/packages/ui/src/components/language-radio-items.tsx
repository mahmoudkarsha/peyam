import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "../primitives/dropdown-menu";
import {
  isLanguage,
  type Language,
  LANGUAGE_CODES,
  LANGUAGES,
} from "../i18n/languages.ts";
import { useLanguage } from "../i18n/use-language.ts";

/** Props of {@link LanguageRadioItems}. */
export interface LanguageRadioItemsProps {
  /** Also keeps the choice elsewhere, such as in the account. */
  onChoose?: ((language: Language) => void) | undefined;
}

/** The languages as choices inside a menu, each in its own words. */
export function LanguageRadioItems({ onChoose }: LanguageRadioItemsProps) {
  const [language, setLanguage] = useLanguage();
  return (
    <DropdownMenuRadioGroup
      value={language}
      onValueChange={(value: string) => {
        if (!isLanguage(value)) return;
        setLanguage(value);
        onChoose?.(value);
      }}
    >
      {LANGUAGE_CODES.map((code) => (
        <DropdownMenuRadioItem key={code} value={code} lang={code}>
          {LANGUAGES[code].nativeName}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
