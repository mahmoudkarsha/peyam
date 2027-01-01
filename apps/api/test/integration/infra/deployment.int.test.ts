import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parse } from "yaml";

/** What `infra/` of the project says about a server. It is read, and nothing of it is started. */
const read = (file: string) =>
  readFileSync(
    new URL(`../../../../../infra/${file}`, import.meta.url),
    "utf8",
  );

it("opens no port of the database, of Redis or of the API, and none to the network", () => {
  const { services } = parse(read("docker/compose.yml"), { merge: true }) as {
    services: Record<string, { ports?: readonly string[] }>;
  };

  for (const name of ["postgres", "redis-cache", "redis-store", "api"])
    expect(services[name], name).not.toHaveProperty("ports");
  const ports = Object.values(services).flatMap((one) => one.ports ?? []);
  expect(ports.filter((port) => !port.startsWith("127.0.0.1:"))).toEqual([]);
});

it("keeps nothing secret of an address in the log of the gateway", () => {
  const [, found = "", kept = ""] =
    /request>uri regexp `([^`]+)` "([^"]+)"/.exec(
      read("docker/caddy/Caddyfile"),
    ) ?? [];
  const pattern = new RegExp(found.replace("(?i)", ""), "i");
  const logged = (address: string) => address.replace(pattern, kept);

  expect(logged("/v1/live?ticket=secret")).toBe("/v1/live?...");
  expect(logged("/api/auth/reset-password/secret?to=1")).toBe(
    "/api/auth/reset-password/...",
  );
  expect(logged("/v1/recordings/one/links")).toBe("/v1/recordings/...");
  expect(logged("/v1/messages")).toBe("/v1/messages");
});

it("gives nobody the whole relay, and no more places than it has ports", () => {
  const settings = read("docker/coturn/turnserver.conf");
  const valueOf = (name: string) =>
    Number(new RegExp(`^${name}=(\\d+)$`, "m").exec(settings)?.[1]);
  const ports = valueOf("max-port") - valueOf("min-port") + 1;

  expect(valueOf("total-quota")).toBeLessThanOrEqual(ports);
  // Ten people at least, each with Wi-Fi, a VPN, and the relay over UDP and TCP: 4 places. Twice, because a call that
  // broke off keeps its places for some minutes (infra/README.md, "Trials by hand").
  expect(valueOf("user-quota")).toBe(8);
  expect(valueOf("total-quota") / valueOf("user-quota")).toBeGreaterThanOrEqual(
    10,
  );
});
