import { MutationObserver } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { createQueryClient } from "./query-client";

it("forgets what was sent as soon as nobody shows it: it may have been a password", async () => {
  const client = createQueryClient();
  const sending = new MutationObserver(client, {
    mutationFn: (password: string) => Promise.resolve(password.length),
  });
  const leave = sending.subscribe(() => undefined);
  await sending.mutate("a-made-up-password");
  leave();

  await vi.waitFor(() => {
    expect(client.getMutationCache().getAll()).toEqual([]);
  });
});
