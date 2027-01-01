import type { IncomingMessage } from "node:http";
import { expect, it } from "vitest";
import { addressOf } from "./address-of.js";

const isProxy = (address: string) => address.startsWith("10.");
const from = (remoteAddress: string, forwarded?: string) =>
  ({
    socket: { remoteAddress },
    headers: { "x-forwarded-for": forwarded },
  }) as unknown as IncomingMessage;

it.each([
  ["8.8.8.8", undefined, "8.8.8.8"],
  // Whoever comes directly can write what they like.
  ["8.8.8.8", "1.1.1.1", "8.8.8.8"],
  ["10.0.0.1", "1.1.1.1", "1.1.1.1"],
  // The visitor wrote the first one, and our proxy added the real one.
  ["10.0.0.1", "9.9.9.9, 1.1.1.1", "1.1.1.1"],
  ["10.0.0.1", "1.1.1.1, 10.0.0.2", "1.1.1.1"],
  ["10.0.0.1", undefined, "10.0.0.1"],
])("from %s with %s it is %s", (remote, forwarded, address) => {
  expect(addressOf(from(remote, forwarded), isProxy)).toBe(address);
});
