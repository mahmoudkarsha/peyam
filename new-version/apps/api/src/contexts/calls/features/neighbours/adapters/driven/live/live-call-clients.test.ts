import { Logger } from "@nestjs/common";
import { expect, it, vi } from "vitest";
import type { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import type { LiveSender } from "@/shared/live/live-sender.js";
import { LiveCallClients } from "./live-call-clients.js";

const clientsWith = (isOpen: () => Promise<boolean>) =>
  new LiveCallClients(
    {} as LiveSender,
    { isOpen } as unknown as ConnectionRegister,
  );
const connection = { userId: "mia", connectionId: "phone" };

it("knows from the register whether a connection is open", async () => {
  const clients = clientsWith(() => Promise.resolve(false));

  expect(await clients.isOpen("acme", connection)).toBe(false);
});

it("ends no call because Redis is away", async () => {
  vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  const clients = clientsWith(() => Promise.reject(new Error("Redis is away")));

  expect(await clients.isOpen("acme", connection)).toBe(true);
});
