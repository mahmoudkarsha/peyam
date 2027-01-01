import { expect, test } from "@playwright/test";

const FIRST_VISITS = [
  { browser: "ar-SY", lang: "ar", dir: "rtl", title: "مرحبًا بعودتك" },
  { browser: "de-DE", lang: "en", dir: "ltr", title: "Welcome back" },
];

for (const { browser: locale, lang, dir, title } of FIRST_VISITS) {
  test(`the first visit with a browser in ${locale} is in ${lang}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();

    await page.goto("/sign-in");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await context.close();
  });
}
