import { renderHook } from "@testing-library/react";
import i18next from "i18next";
import { act } from "react";
import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatDay,
  formatRelative,
  formatTime,
  formatWeekday,
} from "./date.ts";
import { formatMoney, formatNumber } from "./number.ts";
import { formatStorage } from "./storage.ts";
import { useFormat } from "./use-format.ts";

const MOMENT = "2026-09-30T21:05:00Z";
const inZone = (language: "ku" | "ar" | "tr" | "en") => ({
  language,
  timeZone: "Europe/Istanbul",
});

describe("a day", () => {
  // Istanbul is three hours ahead, so the day has changed there.
  it.each([
    ["ku", "Pêncşem, 1 Çiriya pêşîn 2026", "1 Çpê 2026", "1 Çpê"],
    ["tr", "1 Ekim 2026 Perşembe", "1 Eki 2026", "1 Eki"],
    ["en", "Thursday, 1 October 2026", "1 Oct 2026", "1 Oct"],
    ["ar", "الخميس، 1 أكتوبر 2026", "1 أكتوبر 2026", "1 أكتوبر"],
  ] as const)("in %s", (language, full, medium, short) => {
    const options = inZone(language);
    expect(formatDate(MOMENT, "full", options)).toBe(full);
    expect(formatDate(MOMENT, "medium", options)).toBe(medium);
    expect(formatDate(MOMENT, "short", options)).toBe(short);
  });

  it("without a time is the same everywhere", () => {
    expect(formatDay("2026-03-21", "medium", "ku")).toBe("21 Ada 2026");
    expect(formatDay("2026-03-21", "medium", "en")).toBe("21 Mar 2026");
  });

  it("has every month and weekday in Kurmanji", () => {
    const months = Array.from({ length: 12 }, (_, month) =>
      formatDay(
        new Date(Date.UTC(2026, month, 1)).toISOString().slice(0, 10),
        "full",
        "ku",
      ),
    );
    expect(months[0]).toBe("Pêncşem, 1 Kanûna paşîn 2026");
    expect(months.join()).not.toContain("undefined");
    expect(new Set(months).size).toBe(12);
  });
});

describe("a weekday", () => {
  // Istanbul is three hours ahead, so the day has changed there.
  it.each([
    ["ku", "Pêncşem"],
    ["tr", "Per"],
    ["en", "Thu"],
    ["ar", "الخميس"],
  ] as const)("in %s", (language, weekday) => {
    expect(formatWeekday(MOMENT, inZone(language))).toBe(weekday);
  });
});

describe("a time", () => {
  it.each(["ku", "ar", "tr", "en"] as const)(
    "has 24 hours and Latin digits in %s",
    (language) => {
      expect(formatTime(MOMENT, inZone(language))).toBe("00:05");
    },
  );

  it("stands behind its day", () => {
    expect(formatDateTime(MOMENT, inZone("ku"))).toBe("1 Çpê 2026, 00:05");
    expect(formatDateTime(MOMENT, inZone("ar"))).toBe("1 أكتوبر 2026، 00:05");
  });
});

describe("how long ago something was", () => {
  const now = new Date("2026-09-30T12:00:00Z");
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

  it.each([
    [0.5, "niha", "now"],
    [1, "berî deqeyekê", "1 minute ago"],
    [5, "berî 5 deqeyan", "5 minutes ago"],
    [60, "berî saetekê", "1 hour ago"],
    [180, "berî 3 saetan", "3 hours ago"],
    [1440, "duh", "yesterday"],
    [4320, "berî 3 rojan", "3 days ago"],
    [60 * 24 * 70, "berî 2 mehan", "2 months ago"],
    [60 * 24 * 400, "berî salekê", "last year"],
    [-10, "di 10 deqeyan de", "in 10 minutes"],
    [-1440, "sibê", "tomorrow"],
  ])("%d minutes", (minutes, ku, en) => {
    expect(formatRelative(ago(minutes), "ku", now)).toBe(ku);
    expect(formatRelative(ago(minutes), "en", now)).toBe(en);
  });

  it("is told in Arabic and Turkish by the browser", () => {
    expect(formatRelative(ago(5), "tr", now)).toBe("5 dakika önce");
    expect(formatRelative(ago(5), "ar", now)).toBe("قبل 5 دقائق");
    expect(formatRelative(ago(0), "tr", now)).toBe("şimdi");
  });
});

describe("numbers", () => {
  it("have the marks of the language", () => {
    expect(formatNumber(1234.5, "en")).toBe("1,234.5");
    expect(formatNumber(1234.5, "ku")).toBe("1.234,5");
    expect(formatNumber(1234.5, "ar")).toBe("1,234.5");
  });

  it("lose no cent of an amount of money", () => {
    const plain = (text: string) => text.replaceAll("\u00a0", " ");
    expect(plain(formatMoney("1250.50", "USD", "en"))).toBe("$1,250.50");
    expect(plain(formatMoney("1250.50", "TRY", "tr"))).toBe("₺1.250,50");
    expect(formatMoney("9007199254740993.01", "USD", "en")).toContain(
      "9,007,199,254,740,993.01",
    );
  });

  it.each([
    [0, "0 B"],
    [512, "512 B"],
    [2_400_000, "2.3 MiB"],
    [100 * 1024 * 1024, "100 MiB"],
    [48 * 1024 ** 3, "48 GiB"],
    [5_000 * 1024 ** 4, "5,000 TiB"],
  ])("say how big %d bytes are, in steps of 1,024", (bytes, text) => {
    expect(formatStorage(bytes, "en")).toBe(text);
  });
});

it("follows the language that is shown", async () => {
  const { result } = renderHook(() => useFormat());
  expect(result.current.day("2026-09-30")).toBe("30 Sept 2026");
  expect(result.current.number(1234.5)).toBe("1,234.5");

  await act(() => i18next.changeLanguage("ku"));

  expect(result.current.day("2026-09-30")).toBe("30 Îlo 2026");
  expect(result.current.date(new Date(2026, 8, 30))).toBe("30 Îlo 2026");
  expect(result.current.time(new Date(2026, 8, 30, 14, 5))).toBe("14:05");
  expect(result.current.dateTime(new Date(2026, 8, 30, 14, 5))).toBe(
    "30 Îlo 2026, 14:05",
  );
  expect(result.current.relative(new Date())).toBe("niha");
  expect(result.current.money("5", "EUR")).toContain("5,00");
  expect(result.current.bytes(2048)).toBe("2 KiB");
});
