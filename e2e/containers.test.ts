// Who reaches whom inside the stack, and what the recorder may do in the storage.
import { expect, test } from "@playwright/test";
import { reaches, runIn } from "./support/containers.ts";

const INNER = [
  { host: "postgres", port: 5432 },
  { host: "redis-store", port: 6379 },
  { host: "redis-cache", port: 6379 },
  { host: "seaweedfs", port: 8333 },
  { host: "api", port: 3000 },
];

for (const { host, port } of INNER) {
  test(`the websites don't reach ${host}, and the API does`, () => {
    expect(reaches("api", host, port)).toBe(true);
    expect(reaches("web", host, port)).toBe(false);
    expect(reaches("operations-console", host, port)).toBe(false);
  });
}

test("the key of the recorder writes recordings, and nothing else", () => {
  const command = ["sh", "-c", 'node try-key.ts "$S3_BUCKET"'];

  const results = JSON.parse(runIn("recorder", ...command)) as object;

  expect(results).toEqual({
    "write a recording": "allowed",
    "write one in parts": "allowed",
    "read it": "403",
    "ask for its size": "403",
    "list recordings": "403",
    "list everything": "403",
    "see a bucket": "none",
    "write beside recordings": "403",
    "write into a folder with a similar name": "403",
    "write out of the folder": "400",
    "write into the public bucket": "403",
    "copy it out": "403",
    "make a bucket": "403",
    "delete several": "AccessDenied",
    "delete it": "403",
  });
});
