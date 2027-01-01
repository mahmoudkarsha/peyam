import { describe, expect, it } from "vitest";
import { nextPage, signInAddress, withRedirect } from "./next-page";

describe("the page after the login", () => {
  it.each(["/", "/chats/7", "/calls?type=video#top"])(
    "is %s when that was wanted",
    (wanted) => {
      expect(nextPage(wanted)).toBe(wanted);
    },
  );

  it.each([
    null,
    "",
    "chats",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r\\evil.example",
    "javascript:alert(1)",
  ])("is the start instead of %j", (wanted) => {
    expect(nextPage(wanted)).toBe("/");
  });

  it("is kept in the links between the pages of the login", () => {
    expect(signInAddress("/chats/7", "?a=b")).toBe(
      "/sign-in?redirect=%2Fchats%2F7%3Fa%3Db",
    );
    expect(signInAddress("/", "")).toBe("/sign-in");
    expect(withRedirect("/sign-up", "/chats/7", { invite: "x" })).toBe(
      "/sign-up?redirect=%2Fchats%2F7&invite=x",
    );
    expect(withRedirect("/sign-up", "/")).toBe("/sign-up");
  });
});
