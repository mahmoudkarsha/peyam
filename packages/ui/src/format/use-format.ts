import { useLanguage } from "../i18n/use-language.ts";
import {
  type DayStyle,
  formatDate,
  formatDateTime,
  formatDay,
  formatRelative,
  formatTime,
  formatWeekday,
} from "./date.ts";
import { formatMoney, formatNumber } from "./number.ts";
import { formatStorage } from "./storage.ts";

/** The functions for dates, times, numbers and money, in the language that is shown now. */
export function useFormat() {
  const [language] = useLanguage();
  return {
    /** The day of a moment. */
    date: (moment: string | Date, style: DayStyle = "medium") =>
      formatDate(moment, style, { language }),
    /** A day without a time, such as the end of a plan. */
    day: (day: string, style: DayStyle = "medium") =>
      formatDay(day, style, language),
    /** The day in the week. */
    weekday: (moment: string | Date) => formatWeekday(moment, { language }),
    time: (moment: string | Date) => formatTime(moment, { language }),
    dateTime: (moment: string | Date) => formatDateTime(moment, { language }),
    /** "5 minutes ago". */
    relative: (moment: string | Date, now?: Date) =>
      formatRelative(moment, language, now),
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      formatNumber(value, language, options),
    money: (amount: string, currency: string) =>
      formatMoney(amount, currency, language),
    bytes: (bytes: number) => formatStorage(bytes, language),
  };
}
