import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/locales/en.json";

declare module "i18next" {
  // The keys of en.json are the only ones: `t("orders.titel")` doesn't compile.
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}

void i18next.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: "en",
  fallbackLng: "en",
  initAsync: false, // the texts are here already, so the first page has them at once
  interpolation: { escapeValue: false }, // React does it
});
