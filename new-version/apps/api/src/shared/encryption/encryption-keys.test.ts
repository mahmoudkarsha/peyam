import { inspect } from "node:util";
import { describe, expect, it } from "vitest";
import {
  DEVELOPMENT_ENCRYPTION_KEY,
  EncryptionKeys,
  readEncryptionKeys,
} from "./encryption-keys.js";

const ONE = Buffer.alloc(32, 1).toString("base64");
const TWO = Buffer.alloc(32, 2).toString("base64");

const read = (keys: unknown, current: unknown, isOnServer = true) =>
  readEncryptionKeys(
    { PII_KEYS: keys, PII_KEY_CURRENT: current },
    { isOnServer },
  );

function keysOf(list: string, current: string): EncryptionKeys {
  const keys = read(list, current);
  if (Array.isArray(keys)) throw new Error(keys.join());
  return keys;
}

describe("readEncryptionKeys", () => {
  it("reads every key and which one writes", () => {
    const keys = keysOf(`1:${ONE}, 10:${TWO}`, "10");

    expect(keys.currentVersion).toBe(10);
    expect(keys.of(1)).toEqual(Buffer.alloc(32, 1));
    expect(keys.of(10)).toEqual(Buffer.alloc(32, 2));
    expect(keys.of(3)).toBeUndefined();
  });

  it("knows a new key before anything is written with it", () => {
    const keys = keysOf(`1:${ONE},2:${TWO}`, "1");

    expect(keys.currentVersion).toBe(1);
    expect(keys.of(2)).toEqual(Buffer.alloc(32, 2));
  });

  it("lets the first key go once a later one writes", () => {
    expect(keysOf(`2:${TWO}`, "2").of(1)).toBeUndefined();
  });

  it.each([
    undefined,
    "",
    42,
    ONE,
    `0:${ONE}`,
    `01:${ONE}`,
    `10000:${ONE}`,
    `1:${ONE},`,
    `1:${ONE},1:${TWO}`,
    `1:${ONE},2:not base64`,
    `1:${Buffer.alloc(31).toString("base64")}`,
    `1:${Buffer.alloc(33).toString("base64")}`,
  ])("refuses missing or wrong keys: %s", (list) => {
    expect(read(list, "1")).toEqual(["PII_KEYS"]);
  });

  it.each([undefined, "", "2", "01", 1])(
    "refuses a current version without a key: %s",
    (current) => {
      expect(read(`1:${ONE}`, current)).toEqual(["PII_KEY_CURRENT"]);
    },
  );

  it("refuses the published development key in production only", () => {
    const list = `1:${DEVELOPMENT_ENCRYPTION_KEY}`;

    expect(read(list, "1")).toEqual(["PII_KEYS"]);
    expect(read(list, "1", false)).toBeInstanceOf(EncryptionKeys);
  });

  it("never shows a key when it is printed", () => {
    const keys = keysOf(`1:${ONE}`, "1");

    expect(inspect(keys, { depth: 5 })).not.toContain("Buffer");
    expect(JSON.stringify(keys)).toBe('{"currentVersion":1}');
  });

  it("can't be made without the key that writes", () => {
    expect(() => new EncryptionKeys(new Map(), 1)).toThrow(
      "No encryption key of version 1",
    );
  });
});
