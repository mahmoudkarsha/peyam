import { describe, expect, it } from "vitest";
import {
  isSameKind,
  isViewable,
  savedName,
  supportedType,
} from "./file-type.js";

describe("the type that somebody says", () => {
  it.each([
    ["application/pdf", "application/pdf"],
    ["Image/JPG", "image/jpeg"],
    ["audio/webm;codecs=opus", "video/webm"],
    ['audio/mp4; codecs="mp4a.40.2"', "audio/x-m4a"],
    ["text/plain", "text/plain; charset=utf-8"],
    ["text/plain; charset=iso-8859-9", "text/plain; charset=utf-8"],
  ])("is %s, and we call it %s", (said, type) => {
    expect(supportedType(said)).toBe(type);
  });

  it.each([
    "text/html",
    "image/svg+xml",
    "application/x-msdownload",
    "constructor",
    "application/pdf\r\nX-Evil: 1",
    "",
  ])("isn't taken when it is %j", (said) => {
    expect(supportedType(said)).toBeUndefined();
  });
});

it("takes a voice message for a video only within the same container", () => {
  expect(isSameKind("audio/x-m4a", "video/mp4")).toBe(true);
  expect(isSameKind("video/mp4", "video/webm")).toBe(false);
  expect(isSameKind("application/pdf", "application/zip")).toBe(false);
});

it("saves a file under a name with an ending of its type", () => {
  expect(savedName("page.html", "application/pdf")).toBe("page.html.pdf");
  expect(savedName("IMG_1.JPG", "image/jpeg")).toBe("IMG_1.JPG");
  expect(savedName("IMG_1.JPG", "image/webp")).toBe("IMG_1.JPG.webp");
  expect(savedName("noending", "text/plain; charset=utf-8")).toBe(
    "noending.txt",
  );
});

it("shows pictures, PDF, video and sound, and nothing else", () => {
  const shown = [
    "image/gif",
    "application/pdf",
    "video/quicktime",
    "audio/ogg",
  ];

  expect(shown.every(isViewable)).toBe(true);
  expect(
    ["text/plain; charset=utf-8", "application/zip"].some(isViewable),
  ).toBe(false);
});
