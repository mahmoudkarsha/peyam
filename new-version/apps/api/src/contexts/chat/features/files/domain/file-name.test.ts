import { describe, expect, it } from "vitest";
import { fileName } from "./file-name.js";

describe("the name of a file", () => {
  it.each([
    ["../../etc/passwd", ".._.._etc_passwd"],
    ["..\\..\\windows\\system32", ".._.._windows_system32"],
    ["a\r\nContent-Type: text/html\r\n.txt", "aContent-Type: text_html.txt"],
    ["invoice\u202Egpj.exe", "invoicegpj.exe"],
    ["a\u0000b\u200F.txt", "ab.txt"],
    ["..", "file"],
    ["\r\n", "file"],
    ["", "file"],
  ])("is safe to show for %j", (sent, shown) => {
    expect(fileName(sent)).toBe(shown);
  });

  it("is cut at 255 characters, not in the middle of one", () => {
    const cut = fileName("😀".repeat(1000));

    expect(Array.from(cut)).toEqual(Array(255).fill("😀"));
  });
});
