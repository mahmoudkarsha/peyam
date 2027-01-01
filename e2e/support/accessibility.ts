import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "best-practice",
];

/** Finds no mistake in the page as it is now, and nothing that makes the page itself scroll sideways. */
export async function expectAccessible(
  page: Page,
  what: string,
): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .analyze();
  const problems = violations.flatMap(({ id, help, nodes }) =>
    nodes.map(({ html }) => `${help} (${id}): ${html}`),
  );
  expect.soft(problems, what).toEqual([]);

  const pageWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(pageWidth, what).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}
