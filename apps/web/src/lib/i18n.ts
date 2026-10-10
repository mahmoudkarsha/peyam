import dayjs from 'dayjs';
import 'dayjs/locale/ar';
import '@/lib/dayjs-kmr';
import 'dayjs/locale/tr';
import calendar from 'dayjs/plugin/calendar';
import relativeTime from 'dayjs/plugin/relativeTime';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { RTL_LOCALES, type Locale } from '@messenger/shared';
import ar from '@/locales/ar.json';
import en from '@/locales/en.json';
import ku from '@/locales/ku.json';
import tr from '@/locales/tr.json';

dayjs.extend(relativeTime);
dayjs.extend(calendar);

export const SUPPORTED: { code: Locale; label: string }[] = [
  { code: 'ku', label: 'Kurdî' },
  { code: 'ar', label: 'العربية' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'en', label: 'English' },
];

const STORAGE_KEY = 'messenger.locale';

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (saved && SUPPORTED.some((l) => l.code === saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = navigator.language.slice(0, 2) as Locale;
  return SUPPORTED.some((l) => l.code === nav) ? nav : 'ku';
}

function applyDocument(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr';
  dayjs.locale(locale);
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ku: { translation: ku }, ar: { translation: ar }, tr: { translation: tr } },
  lng: initialLocale(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});
applyDocument(i18n.language as Locale);

export function setLocale(locale: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
  void i18n.changeLanguage(locale);
  applyDocument(locale);
}

export default i18n;
