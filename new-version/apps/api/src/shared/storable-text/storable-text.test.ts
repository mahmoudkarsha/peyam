import { describe, expect, it } from "vitest";
import { storableJson, storableText } from "./storable-text.js";

const EMOJI = "\u{1F600}";
const HIGH = EMOJI.charAt(0);
const LOW = EMOJI.charAt(1);

describe("storableText", () => {
  it.each([
    ["a\0b", "ab"],
    [`x${HIGH}`, "x\uFFFD"],
    [`${LOW}x`, "\uFFFDx"],
    [`${HIGH}${EMOJI}`, `\uFFFD${EMOJI}`],
    [`${HIGH}\0${LOW}`, EMOJI],
  ])("drops NUL and replaces half a surrogate pair in %j", (text, stored) => {
    expect(storableText(text)).toBe(stored);
  });

  it("keeps ordinary text", () => {
    const text = `Grüße, ${EMOJI}\n\tمرحبا \u0001`;

    const stored = storableText(text);

    expect(stored).toBe(text);
  });
});

describe("storableJson", () => {
  it("cleans strings and keys at every level without changing the input", () => {
    const input = { "k\0": ["a\0", { b: HIGH }], n: 1, ok: true, none: null };

    const stored = storableJson(input);

    expect(stored).toEqual({
      k: ["a", { b: "\uFFFD" }],
      n: 1,
      ok: true,
      none: null,
    });
    expect(input["k\0"]?.[0]).toBe("a\0");
  });

  it("keeps dates and undefined", () => {
    const at = new Date(0);

    const stored = storableJson({ at });

    expect(stored.at).toBe(at);
    expect(storableJson<unknown>(undefined)).toBeUndefined();
  });

  it("keeps a __proto__ key as a key", () => {
    const parsed: unknown = JSON.parse('{"__proto__":{"x":"a\\u0000"}}');

    const stored = storableJson(parsed);

    expect(JSON.stringify(stored)).toBe('{"__proto__":{"x":"a"}}');
  });
});
