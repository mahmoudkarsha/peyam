import { once } from "node:events";
import { type AddressInfo, createServer, type Server } from "node:net";
import { Readable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { ClamavScanner } from "./clamav-scanner.js";
import { TestScanner } from "./test-scanner.js";

/** In two parts, so that no scanner takes this file for the real one. */
const EICAR = [
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$",
  "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
].join("");

let server: Server | undefined;
afterEach(() => server?.close());

/** Answers as ClamAV does, and remembers what it was sent. */
async function clamavThatSays(answer: string) {
  const seen = { bytes: Buffer.alloc(0) };
  server = createServer((socket) => {
    socket.on("error", () => undefined);
    socket.on("data", (data: Buffer) => {
      seen.bytes = Buffer.concat([seen.bytes, data]);
      const isAll =
        !seen.bytes.includes("INSTREAM") ||
        seen.bytes.subarray(-4).equals(Buffer.alloc(4));
      if (isAll) socket.end(answer === "" ? "" : `${answer}\0`);
    });
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  return { scanner: new ClamavScanner({ host: "127.0.0.1", port }), seen };
}

const file = (...parts: string[]) =>
  Readable.from(parts.map((part) => Buffer.from(part)));

describe("ClamAV", () => {
  it("gets the file in parts, each with its length, and says that it is clean", async () => {
    const { scanner, seen } = await clamavThatSays("stream: OK");

    expect(await scanner.scan(file("ab", "c"))).toEqual({ isClean: true });
    expect(seen.bytes.toString("latin1")).toBe(
      "zINSTREAM\0\0\0\0\u0002ab\0\0\0\u0001c\0\0\0\0",
    );
  });

  it("names what it found", async () => {
    const { scanner } = await clamavThatSays("stream: Win.Test-1 FOUND");

    expect(await scanner.scan(file("x"))).toEqual({
      isClean: false,
      virus: "Win.Test-1",
    });
  });

  it.each(["INSTREAM size limit exceeded. ERROR", "", "stream: something"])(
    "never counts as clean when it answers %j",
    async (answer) => {
      const { scanner } = await clamavThatSays(answer);

      await expect(scanner.scan(file("x"))).rejects.toThrow();
    },
  );

  it("is an error when it is away", async () => {
    const scanner = new ClamavScanner({ host: "127.0.0.1", port: 1 });

    await expect(scanner.scan(file("x"))).rejects.toThrow();
    await expect(scanner.signaturesFrom()).rejects.toThrow();
  });

  it("says from when its signatures are", async () => {
    const { scanner } = await clamavThatSays(
      "ClamAV 1.5.5/28191/Sun Nov 22 06:27:13 2026",
    );

    expect(await scanner.signaturesFrom()).toEqual(
      new Date("2026-11-22T06:27:13Z"),
    );
  });
});

it("without ClamAV, only the test text is found, also when it is cut", async () => {
  const scanner = new TestScanner();

  const found = await scanner.scan(
    file("before ", EICAR.slice(0, 20), EICAR.slice(20), " after"),
  );

  expect(found).toMatchObject({ isClean: false });
  expect(await scanner.scan(file("a letter"))).toEqual({ isClean: true });
});
