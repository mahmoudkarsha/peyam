import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it } from "vitest";
import { useFollowOrganization } from "./follow-organization";

it("forgets what was loaded once another organization is active, and keeps the user", () => {
  const client = new QueryClient();
  client.setQueryData(["user"], "Ada");
  client.setQueryData(["members"], ["Ada"]);
  const { rerender } = renderHook(
    ({ id }) => {
      useFollowOrganization(id);
    },
    {
      initialProps: { id: "acme" },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  expect(client.getQueryData(["members"])).toEqual(["Ada"]);

  rerender({ id: "globex" });

  expect(client.getQueryData(["members"])).toBeUndefined();
  expect(client.getQueryData(["user"])).toBe("Ada");
});
