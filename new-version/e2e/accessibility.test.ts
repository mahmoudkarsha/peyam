import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** What a visitor of the web app can open. A feature with pages behind the login adds a test with a user of its own. */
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

          const { violations } = await new AxeBuilder({ page })
            .withTags([
              "wcag2a",
              "wcag2aa",
              "wcag21a",
              "wcag21aa",
              "wcag22aa",
              "best-practice",
            ])
            .analyze();
          const problems = violations.flatMap(({ id, help, nodes }) =>
            nodes.map(({ html }) => `${help} (${id}): ${html}`),
          );
          expect.soft(problems, locale).toEqual([]);

          // Nothing makes the page itself scroll sideways.
          const pageWidth = await page.evaluate(
            () => document.documentElement.scrollWidth,
          );
          expect(pageWidth, locale).toBeLessThanOrEqual(viewport.width);
          await context.close();
        }
      });
    }
  }
}
