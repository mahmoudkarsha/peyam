import { describe, expect, it } from "vitest";
import { EncryptionKeys } from "./encryption-keys.js";
import { DecryptionError, type Place, SecretBox } from "./secret-box.js";

const first: [number, Buffer] = [1, Buffer.alloc(32, 1)];
const second: [number, Buffer] = [2, Buffer.alloc(32, 2)];
const old = new SecretBox(new EncryptionKeys(new Map([first]), 1));
const rotated = new SecretBox(new EncryptionKeys(new Map([first, second]), 2));

const place: Place = {
  table: "organizations.secrets",
  column: "value_ciphertext",
  id: "row-1",
  organizationId: "org-1",
};
const PLAIN = "sk_test_fake é";

function changed(sealed: string, part: number): string {
  const parts = sealed.split(":");
  const bytes = Buffer.from(parts[part] ?? "", "base64");
  bytes[0] = (bytes[0] ?? 0) ^ 1;
  parts[part] = bytes.toString("base64");
  return parts.join(":");
}

describe("SecretBox", () => {
  it("writes the version, the IV, the tag and the ciphertext (SEC-PII-03a)", () => {
    const [version, ...parts] = old.seal(PLAIN, place).split(":");

    expect(version).toBe("1");
    expect(parts.map((p) => Buffer.from(p, "base64").length)).toEqual([
      12,
      16,
      Buffer.byteLength(PLAIN),
    ]);
  });

  it("reads what it wrote, also an empty text, and never writes it twice alike", () => {
    expect(old.open(old.seal(PLAIN, place), place)).toBe(PLAIN);
    expect(old.open(old.seal("", place), place)).toBe("");
    expect(old.seal(PLAIN, place)).not.toBe(old.seal(PLAIN, place));
  });

  it("writes with the highest version and reads all of them", () => {
    const sealed = rotated.seal(PLAIN, place);

    expect(rotated.currentPrefix).toBe("2:");
    expect(sealed.startsWith("2:")).toBe(true);
    expect(rotated.open(old.seal(PLAIN, place), place)).toBe(PLAIN);
  });

  it.each([
    { table: "runs.webhooks" },
    { column: "other" },
    { id: "row-2" },
    { organizationId: "org-2" },
    { organizationId: undefined },
  ])("refuses a value that was moved: %o", (other) => {
    const sealed = old.seal(PLAIN, place);

    expect(() => old.open(sealed, { ...place, ...other })).toThrow(
      DecryptionError,
    );
  });

  it.each([1, 2, 3])("refuses a text with part %i changed", (part) => {
    const sealed = changed(old.seal(PLAIN, place), part);

    expect(() => old.open(sealed, place)).toThrow("it was changed");
  });

  it("names the version that it has no key for", () => {
    const sealed = rotated.seal(PLAIN, place);

    expect(() => old.open(sealed, place)).toThrow(
      "Can't decrypt organizations.secrets.value_ciphertext of row row-1: there is no key of version 2",
    );
  });

  it.each(["", "plain text", "1:aaaa:bbbb:cccc", "0:a:b:c", "1:a:b"])(
    "refuses %j without repeating it",
    (stored) => {
      expect(() => old.open(stored, place)).toThrow(
        /^Can't decrypt \S+ of row row-1: it isn't an encrypted value$/,
      );
    },
  );
});
