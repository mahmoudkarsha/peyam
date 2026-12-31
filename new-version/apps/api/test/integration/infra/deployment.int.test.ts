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

it("keeps no query of an address in the log of the gateway, such as the token of a link", () => {
  expect(read("docker/caddy/Caddyfile")).toContain('regexp `\\?.*` "?..."');
});
