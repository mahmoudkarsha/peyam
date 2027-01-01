import { storableText } from "@/shared/storable-text/storable-text.js";

/** The longest name, in characters. */
export const MAX_NAME_LENGTH = 255;

/**
 * Characters that change how a name is shown, not what it says: controls (line breaks among them) and the marks that turn the
 * direction of the text, which make `exe.gpj` look like `jpg.exe`.
 */
const HIDDEN =
  /[\p{Cc}\u061C\u200E\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069]/gu;

/**
 * The name of a file, only to show and for the download. It is never part of a key, and has no path in it: what a browser
 * saves is one name in one folder.
 */
export function fileName(sent: string): string {
  const shown = storableText(sent).replace(HIDDEN, "").replace(/[/\\]/g, "_");
  // By code points, as the database counts characters.
  const cut = Array.from(shown).slice(0, MAX_NAME_LENGTH).join("");
  return cut.trim() === "" || cut === "." || cut === ".." ? "file" : cut;
}
