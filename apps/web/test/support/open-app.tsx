import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { Providers } from "../../src/app/providers";
import { createQueryClient } from "../../src/app/query-client";
import { routes } from "../../src/app/router";

/** The whole app at an address, with a user who types and clicks. */
export function openApp(address: string) {
  const router = createMemoryRouter(routes, { initialEntries: [address] });
  const user = userEvent.setup();
  const client = createQueryClient();
  render(
    <Providers client={client}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return {
    user,
    router,
    /** What the app keeps in memory: for tests of what must not stay there. */
    client,
    address: () =>
      `${router.state.location.pathname}${router.state.location.search}`,
  };
}
