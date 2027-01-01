import type { Language } from "@newstarters/talk-ui/i18n/languages";
import { startI18n, type UiTexts } from "@newstarters/talk-ui/i18n/start-i18n";
import ar from "@/locales/ar.json";
import en from "@/locales/en.json";
import ku from "@/locales/ku.json";
import tr from "@/locales/tr.json";
import { appConfig } from "@/shared/config/app-config";

declare module "i18next" {
  // The keys of the two en.json are the only ones: `t("menu.customres")` doesn't compile.
  interface CustomTypeOptions {
    resources: { translation: typeof en & UiTexts };
  }
}

// A text that is missing in one of the languages doesn't compile (REACT-I18N-03).
const texts = { ku, ar, tr, en } satisfies Record<Language, typeof en>;

startI18n({ texts, platformName: appConfig.platformName });
