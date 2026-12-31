import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, asVisitor } from "../../support/world";

describe("a page behind the login", () => {
  it("sends a visitor to the login, and keeps where they wanted to go", async () => {
    asVisitor();
    const { address } = openApp("/chats/7?x=1");
    await waitFor(() => {
      expect(address()).toBe("/sign-in?redirect=%2Fchats%2F7%3Fx%3D1");
    });
  });

  it("leads to the start after the login that follows a logout", async () => {
    asUser();
    server.use(
      http.post("*/api/auth/sign-out", () => {
        asVisitor();
        return HttpResponse.json({ success: true });
      }),
    );
    const { user, address } = openApp("/calls");
    await user.click(
      await screen.findByRole("button", { name: /^Account menu/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    await screen.findByRole("button", { name: "Sign in" });
    expect(address()).toBe("/sign-in");
  });

  it("says that it is loading", () => {
    server.use(http.get("*/v1/me", () => new Promise<never>(() => {})));
    openApp("/calls");
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });

  it.each([
    [503, "OVERLOADED", /We are very busy right now/],
    [429, "RATE_LIMITED", "This couldn't be loaded."],
  ])("says when the API answers %i %s", async (status, code, text) => {
    server.use(http.get("*/v1/me", () => problem(status, code)));
    openApp("/calls");
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("loads again when there was no connection", async () => {
    server.use(http.get("*/v1/me", () => HttpResponse.error()));
    const { user } = openApp("/calls");
    await screen.findByRole("alert");
    asUser();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Calls" }),
    ).toBeInTheDocument();
  });

  it("takes the language of the account, unless this browser has one", async () => {
    asUser({ locale: "ku" });
    openApp("/calls");
    expect(
      await screen.findByRole("heading", { name: "Bang" }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("ku");
  });

  it("keeps the language that was chosen in this browser", async () => {
    localStorage.setItem("language", "en");
    asUser({ locale: "ar" });
    openApp("/calls");
    expect(
      await screen.findByRole("heading", { name: "Calls" }),
    ).toBeInTheDocument();
  });
});
