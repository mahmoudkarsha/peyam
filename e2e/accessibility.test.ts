import { expect, type Page } from "@playwright/test";
import { directChat, message, say } from "./support/chats.ts";
import { enterConsole } from "./support/console.ts";
import { expectAccessible } from "./support/accessibility.ts";
import { test } from "./support/test.ts";
import { CONSOLE } from "./stack.config.ts";

/** What a visitor of the web app can open. */
const PAGES = [
  "/sign-in",
  "/forgot-password",
  "/reset-password?token=x",
  "/two-factor",
  "/verify-email?email=somebody%40example.test",
];

const SCREENS = [
  { name: "phone", width: 320, height: 640 }, // also a laptop zoomed to 400 % (WCAG 1.4.10)
  { name: "laptop", width: 1280, height: 800 },
];

/** One language of each direction. Kurmanji has the longest words. */
const LANGUAGES = ["ku", "ar"];

for (const path of PAGES) {
  for (const { name, ...viewport } of SCREENS) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${path} is accessible on a ${name}, ${colorScheme}`, async ({
        browser,
      }) => {
        for (const locale of LANGUAGES) {
          const context = await browser.newContext({
            viewport,
            colorScheme,
            locale,
            reducedMotion: "reduce",
          });
          const page = await context.newPage();
          await page.goto(path);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await expect(page.locator("html")).toHaveAttribute("lang", locale);

          await expectAccessible(page, locale);
          await context.close();
        }
      });
    }
  }
}

/** The main pages behind the login. The chat has its conversation beside it. */
const PAGES_OF_OWNERS = [
  "/chats",
  "/calls",
  "/recordings",
  "/administration",
  "/administration/members",
  "/administration/settings",
  "/administration/plan",
  "/organization",
  "/account",
];

/** Opens a page, and waits until it has what it shows. */
async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
}

for (const { name, ...viewport } of SCREENS) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`the pages behind the login are accessible on a ${name}, ${colorScheme}`, async ({
      office: { owner, member },
    }) => {
      test.slow(); // ten pages
      const { page } = owner;
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize(viewport);
      const id = await directChat(owner.client, member.userId);
      await page.goto(`/chats/${id}`);
      await say(page, "Is the bread ready?");
      await expect(message(page, "Is the bread")).toContainText("Sent");

      for (const path of [`/chats/${id}`, ...PAGES_OF_OWNERS]) {
        await open(page, path);
        await expectAccessible(page, path);
      }
    });
  }
}

const PAGES_OF_CONSOLE = ["/", "/customers", "/customers/new", "/plans"];

for (const { name, ...viewport } of SCREENS) {
  test(`the console is accessible on a ${name}`, async ({
    platform,
    visit,
  }) => {
    const { page } = await visit(platform.admin, {
      baseURL: CONSOLE,
      viewport,
    });
    await enterConsole(page, platform.admin);

    for (const path of PAGES_OF_CONSOLE) {
      await open(page, path);
      await expectAccessible(page, path);
    }
  });
}
