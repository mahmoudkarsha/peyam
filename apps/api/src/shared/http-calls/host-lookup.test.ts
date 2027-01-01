import { promises as dns } from "node:dns";
import { once } from "node:events";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { anyAddresses, lookupWith, publicAddresses } from "./host-lookup.js";

afterEach(() => {
  vi.restoreAllMocks();
});

/** What the name servers say. Undefined is an answer without an address of that kind. */
function nameServersSay(v4?: string[], v6?: string[], code = "ENODATA"): void {
  const answer = (addresses?: string[]) => () =>
    addresses === undefined
      ? Promise.reject(Object.assign(new Error("no answer"), { code }))
      : Promise.resolve(addresses);
  vi.spyOn(dns.Resolver.prototype, "resolve4").mockImplementation(answer(v4));
  vi.spyOn(dns.Resolver.prototype, "resolve6").mockImplementation(answer(v6));
}

describe("publicAddresses", () => {
  it("finds all addresses of a public host", async () => {
    nameServersSay(["93.184.215.14"], ["2606:2800:21f::1"]);

    await expect(publicAddresses("example.com")).resolves.toEqual([
      { address: "93.184.215.14", family: 4 },
      { address: "2606:2800:21f::1", family: 6 },
    ]);
  });

  it("refuses a host when only one of its addresses is private", async () => {
    nameServersSay(["93.184.215.14", "10.0.0.5"]);

    await expect(publicAddresses("mixed.example")).rejects.toMatchObject({
      problem: "URL_NOT_ALLOWED",
    });
  });

  it.each(["localhost", "LOCALHOST.", "db.localhost"])(
    "refuses %s without asking anybody",
    async (host) => {
      const ask = vi.spyOn(dns.Resolver.prototype, "resolve4");

      await expect(publicAddresses(host)).rejects.toMatchObject({
        problem: "URL_NOT_ALLOWED",
      });
      expect(ask).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["ENOTFOUND", "NETWORK_ERROR"],
    ["ETIMEOUT", "TIMEOUT"],
    ["ECANCELLED", "TIMEOUT"],
  ])("turns %s into %s", async (reason, problem) => {
    nameServersSay(undefined, undefined, reason);

    await expect(publicAddresses("nobody.example")).rejects.toMatchObject({
      problem,
    });
  });
});

describe("lookupWith", () => {
  it("connects to the address that was checked, and looks it up once", async () => {
    const server = http.createServer((_request, response) => {
      response.end("here");
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as AddressInfo;
    const find = vi.fn(async () =>
      Promise.resolve([{ address: "127.0.0.1", family: 4 }]),
    );

    const request = http.get({
      host: "customer.example",
      port,
      lookup: lookupWith(find),
      agent: false,
    });
    const [response] = (await once(request, "response")) as [
      http.IncomingMessage,
    ];

    expect(response.statusCode).toBe(200);
    expect(find).toHaveBeenCalledExactlyOnceWith("customer.example");
    response.resume();
    server.close();
  });

  it("fails when there is no address of the wanted kind", async () => {
    const lookup = lookupWith(async () =>
      Promise.resolve([{ address: "127.0.0.1", family: 4 }]),
    );

    const error = await new Promise((resolve) => {
      lookup("only-v4.example", { family: 6 }, resolve);
    });

    expect(error).toBeInstanceOf(Error);
  });
});

it("finds names of the hosts file for a developer", async () => {
  const found = await anyAddresses("localhost");

  expect(found.length).toBeGreaterThan(0);
});
