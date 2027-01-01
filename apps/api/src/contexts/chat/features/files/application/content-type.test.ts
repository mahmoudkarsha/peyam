import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { typeOfBuffer, typeOfStream } from "./content-type.js";

const PDF = Buffer.from("%PDF-1.7\n%some content");
const KURDISH = Buffer.from("Silav, ev nivîsek e. سڵاو");

/** As a whole, and in parts of three bytes, so that characters are cut in the middle. */
const both = async (content: Buffer, name: string) => {
  const parts = Array.from(
    { length: Math.ceil(content.length / 3) },
    (_, index) => content.subarray(index * 3, index * 3 + 3),
  );
  const open = async () => Promise.resolve(Readable.from(parts));
  return [await typeOfBuffer(content, name), await typeOfStream(open, name)];
};

describe("the type of a content", () => {
  it.each([
    ["a PDF that is called a page", PDF, "page.html", "application/pdf"],
    ["a text", KURDISH, "silav.TXT", "text/plain; charset=utf-8"],
    ["a text under another name", KURDISH, "silav.html", undefined],
    ["a page", Buffer.from("<!doctype html><p>"), "a.pdf", undefined],
    [
      "a drawing",
      Buffer.from('<?xml version="1.0"?><svg/>'),
      "a.txt",
      undefined,
    ],
    ["a program", Buffer.from("MZ\0\0\u0003"), "a.pdf", undefined],
    ["no text", Buffer.from([0xc3, 0x28, 0x41]), "a.txt", undefined],
    ["a text with a zero in it", Buffer.from("a\0b"), "a.txt", undefined],
  ])("is read from its bytes: %s", async (_, content, name, type) => {
    expect(await both(content, name)).toEqual([type, type]);
  });

  it("isn't known when the storage breaks off", async () => {
    const broken = new Readable({
      read() {
        this.destroy(new Error("the storage is away"));
      },
    });

    await expect(
      typeOfStream(async () => Promise.resolve(broken), "a.pdf"),
    ).rejects.toThrow("the storage is away");
  });
});
