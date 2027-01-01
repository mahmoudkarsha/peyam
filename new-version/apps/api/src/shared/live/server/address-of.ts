import type { IncomingMessage } from "node:http";

/** Whether an address is one of our own proxies: `app.get("trust proxy fn")` of Express. */
export type IsProxy = (address: string, distance: number) => boolean;

/**
 * The address of a visitor whose request doesn't go through Express, found in the same way: from our side on, the first address that isn't
 * one of our proxies. What a visitor writes into the header comes after that, and doesn't count.
 */
export function addressOf(request: IncomingMessage, isProxy: IsProxy): string {
  const header = request.headers["x-forwarded-for"] ?? "";
  const behind = String(header)
    .split(",")
    .map((address) => address.trim())
    .filter((address) => address !== "")
    .reverse();
  const all = [request.socket.remoteAddress ?? "", ...behind];
  const visitor = all.find((address, distance) => !isProxy(address, distance));
  return visitor ?? all.at(-1) ?? "";
}
