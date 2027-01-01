import { describe, expect, it } from "vitest";
import { currencyDigits, toDecimal, toMinor } from "./money.ts";
import { formatStorage, GIBIBYTE } from "./storage.ts";

describe("money", () => {
  it.each([
    [1999, "EUR", "19.99"],
    [5, "EUR", "0.05"],
    [0, "USD", "0.00"],
    [100_000_000_000, "TRY", "1000000000.00"],
    [1500, "JPY", "1500"],
  ])("writes %d of %s as %s", (minor, currency, text) => {
    expect(toDecimal(minor, currency)).toBe(text);
  });

  it.each([
    ["19.99", 1999],
    ["19,9", 1990],
    [" 20 ", 2000],
    ["0.29", 29],
    ["1.", 100],
  ])("reads %j as %d cents", (text, minor) => {
    expect(toMinor(text, "EUR")).toBe(minor);
  });

  it.each(["", "-1", "1.999", "1,000.00", "ten", "1e3"])(
    "takes %j for no amount",
    (text) => {
      expect(toMinor(text, "EUR")).toBeUndefined();
    },
  );

  it("knows how many digits a currency has", () => {
    expect([currencyDigits("EUR"), currencyDigits("JPY")]).toEqual([2, 0]);
  });
});

it("shows storage in steps of 1,024", () => {
  expect(formatStorage(10 * GIBIBYTE, "en")).toBe("10 GiB");
  expect(formatStorage(1536, "tr")).toBe("1,5 KiB");
  expect(formatStorage(0, "en")).toBe("0 B");
});
