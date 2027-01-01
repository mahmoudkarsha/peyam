import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";

/** Draws something on a page of its own, and gives a user who types and clicks. */
export function show(ui: ReactNode) {
  const user = userEvent.setup();
  return { user, ...render(<main>{ui}</main>) };
}

/** Like {@link show}, for a whole page that has its own `<main>`. */
export function showPage(ui: ReactNode) {
  const user = userEvent.setup();
  return { user, ...render(ui) };
}

/** Like {@link show}, for what needs a router: links, and the warning before a page is left. */
export function showWithRouter(ui: ReactNode, address = "/") {
  const router = createMemoryRouter(
    [
      { path: "*", element: <main>{ui}</main> },
      { path: "/elsewhere", element: <main>Elsewhere</main> },
    ],
    { initialEntries: [address] },
  );
  const user = userEvent.setup();
  return { user, router, ...render(<RouterProvider router={router} />) };
}
