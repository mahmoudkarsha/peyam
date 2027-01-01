import { buffer } from "node:stream/consumers";
import type { StartedTestContainer } from "testcontainers";
import { afterAll, beforeAll, expect, it } from "vitest";
import { newFileKey } from "@/shared/file-storage/file-key.js";
import { S3FileStorage } from "@/shared/file-storage/s3/s3-file-storage.js";
import { startStorage } from "../../support/storage-container.js";

const FILE = Buffer.from("a file");

let container: StartedTestContainer;
let storage: S3FileStorage;
beforeAll(async () => {
  const started = await startStorage();
  container = started.container;
  storage = new S3FileStorage(started.options);
}, 120_000);
afterAll(async () => container.stop());

it("gives back what was stored", async () => {
  const key = newFileKey("example");

  await storage.put(key, FILE, "text/plain");

  expect(await buffer(await storage.get(key))).toEqual(FILE);
});

it("makes a link that downloads the file with its name, without a login", async () => {
  const key = newFileKey("example");
  await storage.put(key, FILE, "text/plain");

  const answer = await fetch(await storage.downloadUrl(key, "nivîs.txt"));

  expect(answer.status).toBe(200);
  expect(answer.headers.get("content-disposition")).toMatch(/^attachment/);
  expect(Buffer.from(await answer.arrayBuffer())).toEqual(FILE);
});

it("has nothing of a deleted file, and deletes it twice", async () => {
  const key = newFileKey("example");
  await storage.put(key, FILE, "text/plain");

  await storage.delete(key);
  await storage.delete(key);

  await expect(storage.get(key)).rejects.toThrow();
});
