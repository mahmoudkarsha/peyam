import axe from "axe-core";
import { expect } from "vitest";

/**
 * Fails when axe finds a mistake in what is on the page now (REACT-A11Y-08).
 *
 * A test calls it once the page has its data, and again when a dialog is open. jsdom doesn't draw anything, so contrast, sizes and
 * phone widths are checked in the E2E tests.
 *
 * @param part - Only this part of the page, such as an open menu.
 */
export async function expectAccessible(
  part: Element = document.body,
): Promise<void> {
  const { violations } = await axe.run(part, {
    rules: {
      "color-contrast": { enabled: false },
      // A menu is drawn at the end of the page, outside every landmark.
      region: { enabled: part === document.body },
    },
  });
  const problems = violations.flatMap(({ id, help, nodes }) =>
    nodes.map(({ html }) => `${help} (${id}): ${html}`),
  );
  expect(problems).toEqual([]);
}
