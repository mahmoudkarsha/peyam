import { LANGUAGE_CODES, LANGUAGES } from "@newstarters/talk-ui/i18n/languages";

/** The languages of emails, each written in itself. */
export const LANGUAGE_CHOICES: Readonly<Record<string, string>> =
  Object.fromEntries(
    LANGUAGE_CODES.map((code) => [code, LANGUAGES[code].nativeName]),
  );
