import i18next from "i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import ar from "../locales/ar.json" with { type: "json" };
import en from "../locales/en.json" with { type: "json" };
import ku from "../locales/ku.json" with { type: "json" };
import tr from "../locales/tr.json" with { type: "json" };
import { isolate, platformNameInText } from "./isolate.ts";
import {
  hasChosenLanguage,
  saveLanguage,
  wantedLanguage,
} from "./languages.ts";
import { mergeTexts } from "./start-i18n.ts";

const browserSpeaks = (...languages: string[]) =>
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the first language", () => {
  it.each([
    [["ku-TR", "tr"], "ku"],
    [["de-DE", "ar-SY", "en"], "ar"],
    [["tr"], "tr"],
    [["en-US"], "en"],
    [["de", "fr"], "en"],
    [[], "en"],
  ])("for a browser with %j is %s", (languages, wanted) => {
    browserSpeaks(...languages);
    expect(wantedLanguage()).toBe(wanted);
  });

  it("is the one that was chosen here before", () => {
    browserSpeaks("tr");
    expect(hasChosenLanguage()).toBe(false);
    saveLanguage("ku");
    expect(wantedLanguage()).toBe("ku");
    expect(hasChosenLanguage()).toBe(true);
  });

  it("works in a browser that blocks storage", () => {
    browserSpeaks("ar");
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    saveLanguage("tr");
    expect(wantedLanguage()).toBe("ar");
  });
});

it.each([
  ["ar", "rtl"],
  ["ku", "ltr"],
])("tells the browser that %s is read %s", async (language, direction) => {
  await i18next.changeLanguage(language);
  expect(document.documentElement.lang).toBe(language);
  expect(document.documentElement.dir).toBe(direction);
});

/** Every key with its text. The forms for numbers count as one key: Arabic has six of them, Turkish two. */
function flat(texts: object, before = ""): [string, string][] {
  return Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[before + key.replace(/_(zero|one|two|few|many|other)$/, ""), value]]
      : flat(value as object, `${before}${key}.`),
  );
}
const keysOf = (texts: object) => [...new Set(flat(texts).map(([key]) => key))];

describe.each(Object.entries({ ku, ar, tr }))("the texts in %s", (_, texts) => {
  it("have the keys of the English ones", () => {
    expect(keysOf(texts).toSorted()).toEqual(keysOf(en).toSorted());
  });

  it("have no empty text and the same values in them", () => {
    const valuesOf = (text = "") =>
      (text.match(/\{\{[^}]+\}\}/g) ?? []).toSorted();
    const english = new Map(flat(en));
    for (const [key, text] of flat(texts)) {
      expect(text.trim(), key).not.toBe("");
      // "One row" may leave the number out.
      if (!key.startsWith("list.rows"))
        expect(valuesOf(text), key).toEqual(valuesOf(english.get(key)));
    }
  });
});

describe("texts of two files", () => {
  it("are put together, section by section", () => {
    const merged = mergeTexts(
      { page: { home: "Home", loading: "…" } },
      { page: { home: "Start" }, chats: { title: "Chats" } },
    );
    expect(merged).toEqual({
      page: { home: "Start", loading: "…" },
      chats: { title: "Chats" },
    });
  });
});

describe("names inside a text", () => {
  it("keep their own direction", () => {
    expect(isolate("Rojda")).toBe("\u2068Rojda\u2069");
    expect(isolate(isolate("Rojda"))).toBe(isolate("Rojda"));
    expect(isolate(12)).toBe("12");
  });

  it("the platform's is only marked when it isn't Latin", () => {
    expect(platformNameInText("Acme")).toBe("Acme");
    expect(platformNameInText("سلام")).toBe("\u2068سلام\u2069");
  });
});
