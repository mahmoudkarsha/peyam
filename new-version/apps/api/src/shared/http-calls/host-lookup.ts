import { type LookupAddress, promises as dns } from "node:dns";
import type { LookupFunction } from "node:net";
import { isBlockedAddress } from "./blocked-addresses.js";
import { HttpCallError } from "./http-call-error.js";

/** How long finding a host may take. Slow name servers of customers must not hold up anybody else. */
const LOOKUP_MS = 5000;
const QUERY = { timeout: 1500, tries: 2 };
const THIS_MACHINE = /(?:^|\.)localhost\.?$/i;

/** Finds the addresses of a host. */
export type FindAddresses = (host: string) => Promise<LookupAddress[]>;

/**
 * The addresses of a host, when all of them are public.
 *
 * It asks the name servers itself. Node's normal lookup uses a few threads that the whole process shares, so names that nobody
 * answers for would also stop the lookup of our own database.
 *
 * @throws HttpCallError with `URL_NOT_ALLOWED` when one of them isn't public, and `TIMEOUT` when nobody answers.
 */
export const publicAddresses: FindAddresses = async (host) => {
  if (THIS_MACHINE.test(host)) throw notPublic();
  // One for each lookup, so that giving up on one doesn't end the others.
  const resolver = new dns.Resolver(QUERY);
  const timer = setTimeout(() => {
    resolver.cancel();
  }, LOOKUP_MS);
  const [v4, v6] = await Promise.allSettled([
    resolver.resolve4(host),
    resolver.resolve6(host),
  ]);
  clearTimeout(timer);
  const found = [
    ...(v4.status === "fulfilled" ? v4.value : []).map((address) => ({
      address,
      family: 4,
    })),
    ...(v6.status === "fulfilled" ? v6.value : []).map((address) => ({
      address,
      family: 6,
    })),
  ];
  if (found.length === 0) throw nothingFound([v4, v6]);
  if (found.some(({ address }) => isBlockedAddress(address))) throw notPublic();
  return found;
};

/** All addresses of a host, also private ones. For a developer's computer, where names come from the hosts file. */
export const anyAddresses: FindAddresses = async (host) =>
  dns.lookup(host, { all: true, order: "verbatim" });

/**
 * A lookup for `http.request`. The connection then goes to an address that was checked, so another answer of the name server a moment
 * later changes nothing.
 */
export function lookupWith(find: FindAddresses): LookupFunction {
  return (host, options, callback) => {
    find(host).then(
      (found) => {
        const usable = found.filter(
          ({ family }) => !options.family || family === options.family,
        );
        const [first] = usable;
        if (first === undefined) callback(new Error("no address"), "");
        else if (options.all === true) callback(null, usable);
        else callback(null, first.address, first.family);
      },
      (error: unknown) => {
        callback(error as Error, "");
      },
    );
  };
}

function notPublic(): HttpCallError {
  return new HttpCallError("URL_NOT_ALLOWED", "The host has a private address");
}

function nothingFound(
  answers: readonly PromiseSettledResult<unknown>[],
): HttpCallError {
  const isLate = answers.some(
    (answer) =>
      answer.status === "rejected" &&
      ["ETIMEOUT", "ECANCELLED"].includes(
        (answer.reason as { code?: string }).code ?? "",
      ),
  );
  return isLate
    ? new HttpCallError("TIMEOUT", "Looking up the host took too long")
    : new HttpCallError("NETWORK_ERROR", "The host doesn't exist");
}
