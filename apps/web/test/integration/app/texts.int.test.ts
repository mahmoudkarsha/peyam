import { describe, expect, it } from "vitest";
import ar from "@/locales/ar.json";
import en from "@/locales/en.json";
import ku from "@/locales/ku.json";
import tr from "@/locales/tr.json";

/** Every key with its text. The forms for numbers count as one key: Arabic has six of them, Turkish two. */
function flat(texts: object, before = ""): [string, string][] {
  return Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[before + key.replace(/_(zero|one|two|few|many|other)$/, ""), value]]
      : flat(value as object, `${before}${key}.`),
  );
}

const english = new Map(flat(en));
const valuesOf = (text = "") => (text.match(/\{\{[^}]+\}\}/g) ?? []).toSorted();

describe.each(Object.entries({ ku, ar, tr }))("the texts in %s", (_, texts) => {
  it("have the keys of the English ones, and the same values in them", () => {
    const translated = new Map(flat(texts));
    expect([...translated.keys()].toSorted()).toEqual(
      [...english.keys()].toSorted(),
    );
    for (const [key, text] of translated) {
      expect(text.trim(), key).not.toBe("");
      expect(valuesOf(text), key).toEqual(valuesOf(english.get(key)));
    }
  });
});

it("no text names the platform: its name is a setting", () => {
  // Not in Kurmanji, where "peyam" is a message.
  expect(JSON.stringify([ar, tr, en])).not.toMatch(/peyam|newstarters/i);
});
