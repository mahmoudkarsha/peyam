import { screen } from "@testing-library/react";
import i18next from "i18next";
import { describe, expect, it } from "vitest";
import { login } from "../../support/answers";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import {
  CUSTOMER_ID,
  ORGANIZATION_ID,
  platformAnswers,
} from "../../support/platform";
import { server } from "../../support/server";
import { asSuperAdmin, asVisitor } from "../../support/world";

const VISITOR_PAGES = [
  "/sign-in",
  "/two-factor",
  "/forgot-password",
  "/set-password",
  "/set-password?token=abc",
];
const PAGES = [
  "/",
  "/account",
  "/nowhere",
  "/customers",
  "/customers/new",
  `/customers/${CUSTOMER_ID}`,
  "/organizations",
  `/organizations/${ORGANIZATION_ID}`,
  "/users",
  "/account-invitations",
  "/settings",
  "/mail",
  "/jobs",
  "/audit-log",
  "/plans",
  "/subscriptions",
  "/payments",
  "/second-step",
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
    await screen.findByRole("heading", { level: 1 });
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
      asVisitor();
      await look(address);
    },
  );

  it.each(PAGES)("%s has no mistake that axe finds", async (address) => {
    asSuperAdmin({ twoFactorEnabled: false });
    server.use(...platformAnswers());
    await look(address);
  });

  it("the page for a customer's account has no mistake that axe finds", async () => {
    asSuperAdmin({ role: "user" });
    server.use(login("post", "sign-out"));
    await look("/");
  });
});
