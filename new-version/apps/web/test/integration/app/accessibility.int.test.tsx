import { screen } from "@testing-library/react";
import i18next from "i18next";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { problem } from "../../support/answers";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { withConversations } from "../../support/calls";
import { withRecordings } from "../../support/recordings";
import { server } from "../../support/server";
import { asUser, asVisitor } from "../../support/world";

const VISITOR_PAGES = [
  "/sign-in",
  "/sign-up",
  "/sign-up?invite=old",
  "/verify-email?email=rojda%40example.test",
  "/forgot-password",
  "/reset-password",
  "/reset-password?token=abc",
  "/two-factor",
  "/invite/abc",
];
const USER_PAGES = [
  "/chats",
  "/chats/7",
  "/calls",
  "/administration",
  "/administration/members",
  "/administration/invitations",
  "/administration/settings",
  "/administration/audit-log",
  "/administration/plan",
  "/second-step",
  "/organization",
  "/recordings",
  "/recordings/accesses",
  "/account",
  "/nowhere",
];

/** Light, dark, and from right to left. What only a real browser can see, such as contrast, is tested in `e2e/`. */
const LOOKS = [
  ["en", "light"],
  ["ku", "dark"],
  ["ar", "light"],
  ["ar", "dark"],
] as const;

describe.each(LOOKS)("in %s, %s", (language, theme) => {
  async function look(address: string) {
    localStorage.setItem("language", language);
    localStorage.setItem("theme", theme);
    await i18next.changeLanguage(language);
    openApp(address);
    await screen.findAllByRole("heading", { level: 1 });
    expect(document.documentElement).toHaveAttribute(
      "dir",
      language === "ar" ? "rtl" : "ltr",
    );
    expect(document.documentElement.classList.contains("dark")).toBe(
      theme === "dark",
    );
    await expectAccessible();
    expect(document.title).not.toBe("");
  }

  it.each(VISITOR_PAGES)(
    "%s has no mistake that axe finds",
    async (address) => {
      asVisitor(!address.includes("invite=old"));
      server.use(
        http.post("*/v1/organization-invitations/inspect", () =>
          HttpResponse.json({
            organizationName: "Sahel",
            invitedByName: "Azad",
            email: "rojda@example.test",
            role: "ADMIN",
            status: "PENDING",
            expiresAt: "2099-01-01T00:00:00Z",
            accountExists: false,
          }),
        ),
      );
      await look(address);
    },
  );

  it.each(USER_PAGES)("%s has no mistake that axe finds", async (address) => {
    asUser();
    withConversations();
    withRecordings();
    await look(address);
  });

  it("the page for a temporary password has no mistake that axe finds", async () => {
    server.use(
      http.get("*/v1/me", () => problem(403, "PASSWORD_CHANGE_REQUIRED")),
    );
    await look("/chats");
  });
});
