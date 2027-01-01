import { expect, it } from "vitest";
import { StorageFullError } from "./file.errors.js";
import { assertFits, fits } from "./storage-room.js";

const STORED = { files: 60, recordings: 30 };

it("counts recordings too, and allows exactly full", () => {
  expect(fits(STORED, 10, 100)).toBe(true);
  expect(fits(STORED, 11, 100)).toBe(false);
});

it("has no end without a limit", () => {
  expect(fits(STORED, Number.MAX_SAFE_INTEGER, undefined)).toBe(true);
});

it("says what the limit is", () => {
  const refuse = () => {
    assertFits(STORED, 11, 100);
  };

  expect(refuse).toThrow(StorageFullError);
  expect(new StorageFullError(100).extensions).toEqual({
    planLimit: { name: "STORAGE_BYTES", value: 100 },
  });
});
