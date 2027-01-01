import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** One page of each kind: a list, a form, a detail page, the login. */
const PAGES = ["/orders", "/orders/new", "/orders/42", "/login"];

const SCREENS = [
  { name: "phone", width: 320, height: 640 }, // also a laptop zoomed to 400 % (WCAG 1.4.10)
  { name: "laptop", width: 1280, height: 800 },
];

for (const path of PAGES) {
  for (const { name, ...viewport } of SCREENS) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`${path} is accessible on a ${name}, ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.locator("[aria-busy=true]")).toHaveCount(0); // the data is there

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
        expect.soft(problems).toEqual([]);

        // Nothing makes the page itself scroll sideways.
        const pageWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        expect(pageWidth).toBeLessThanOrEqual(viewport.width);
      });
    }
  }
}
