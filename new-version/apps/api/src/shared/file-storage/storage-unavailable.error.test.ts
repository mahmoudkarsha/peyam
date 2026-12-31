import { describe, expect, it } from "vitest";
import { S3FileStorage } from "./s3/s3-file-storage.js";
import {
  StorageUnavailableError,
  unavailable,
} from "./storage-unavailable.error.js";

describe("a storage that fails", () => {
  it("gives an error with a code, and none of its words", () => {
    const said = new Error("InternalError: bucket hidden-name, ECONNREFUSED");
    let thrown: unknown;
    try {
      unavailable(said);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(StorageUnavailableError);
    expect(thrown).toMatchObject({
      code: "FILE_STORAGE_UNAVAILABLE",
      cause: said,
    });
    expect((thrown as Error).message).not.toContain("hidden-name");
  });

  it("keeps a missing file what it is", () => {
    const missing = Object.assign(new Error("gone"), { name: "NoSuchKey" });
    expect(() => unavailable(missing)).toThrow(missing);
  });
});

describe("a storage that is away", () => {
  const storage = new S3FileStorage({
    endpoint: "http://127.0.0.1:1", // nothing listens there
    publicEndpoint: "http://127.0.0.1:1",
    region: "us-east-1",
    bucket: "none",
    accessKeyId: "none",
    secretAccessKey: "none",
  });

  it.each([
    ["put", () => storage.put("a", Buffer.from("a"), "text/plain")],
    ["get", () => storage.get("a")],
    ["delete", () => storage.delete("a")],
  ])("says so on %s", async (_, call) => {
    await expect(call()).rejects.toBeInstanceOf(StorageUnavailableError);
  });
});
