import axe from "axe-core";
import { expect } from "vitest";

/**
 * Fails when axe finds a mistake in what is on the page now (REACT-A11Y-08).
 *
 * A test calls it once the page has its data, and again when a dialog is open. jsdom doesn't draw anything, so contrast, sizes and
 * phone widths are checked in the E2E tests.
 */
export async function expectAccessible(): Promise<void> {
  const { violations } = await axe.run(document.body, {
    rules: { "color-contrast": { enabled: false } },
  });
  const problems = violations.flatMap(({ id, help, nodes }) =>
    nodes.map(({ html }) => `${help} (${id}): ${html}`),
  );
  expect(problems).toEqual([]);
}
