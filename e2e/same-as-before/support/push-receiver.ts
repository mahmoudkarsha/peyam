// A push service on this computer, as the standard of Web Push describes it (RFC 8030 and 8291). The same for both
// versions. The API must trust its certificate: `new-stack/start.sh` makes it and tells Node about it.
import {
  createDecipheriv,
  createECDH,
  createHmac,
  randomBytes,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const certificate = (name: string): Buffer =>
  readFileSync(fileURLToPath(new URL(`../.certs/${name}`, import.meta.url)));

/** What a browser gives the server, so that it can send to it. */
export interface Subscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** A push service of this computer: takes and decrypts what is pushed to it. */
export class Receiver {
  readonly #arrived: unknown[] = [];
  readonly #ecdh = createECDH("prime256v1");
  readonly #auth = randomBytes(16);
  #server: Server | undefined;
  subscription: Subscription = { endpoint: "", keys: { p256dh: "", auth: "" } };

  async open(): Promise<this> {
    const p256dh = this.#ecdh.generateKeys().toString("base64url");
    const server = createServer(
      { key: certificate("key.pem"), cert: certificate("cert.pem") },
      (request, answer) => {
        const parts: Buffer[] = [];
        request.on("data", (part: Buffer) => parts.push(part));
        request.on("end", () => {
          this.#arrived.push(JSON.parse(this.#decrypt(Buffer.concat(parts))));
          answer.writeHead(201).end();
        });
      },
    );
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    this.#server = server;
    const { port } = server.address() as AddressInfo;
    const endpoint = `https://127.0.0.1:${String(port)}/push/${randomBytes(8).toString("hex")}`;
    this.subscription = {
      endpoint,
      keys: { p256dh, auth: this.#auth.toString("base64url") },
    };
    return this;
  }

  /** The next message, as its sender wrote it. */
  async next(timeout = 10_000): Promise<unknown> {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (this.#arrived.length > 0) return this.#arrived.shift();
      await sleep(50);
    }
    throw new Error("no push message arrived");
  }

  count(): number {
    return this.#arrived.length;
  }

  async close(): Promise<void> {
    const server = this.#server;
    if (server === undefined) return;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    this.#server = undefined;
  }

  #decrypt(body: Buffer): string {
    const salt = body.subarray(0, 16);
    const length = body.readUInt8(20);
    const theirs = body.subarray(21, 21 + length);
    const sealed = body.subarray(21 + length);
    const hmac = (key: Buffer, ...data: (Buffer | string)[]): Buffer => {
      const sum = createHmac("sha256", key);
      for (const piece of data) sum.update(piece);
      return sum.digest();
    };
    const shared = hmac(this.#auth, this.#ecdh.computeSecret(theirs));
    const one = Buffer.from([1]);
    const material = hmac(
      shared,
      "WebPush: info\0",
      this.#ecdh.getPublicKey(),
      theirs,
      one,
    );
    const key = hmac(salt, material);
    const content = hmac(key, "Content-Encoding: aes128gcm\0", one).subarray(
      0,
      16,
    );
    const nonce = hmac(key, "Content-Encoding: nonce\0", one).subarray(0, 12);
    const opened = createDecipheriv("aes-128-gcm", content, nonce);
    opened.setAuthTag(sealed.subarray(-16));
    const plain = Buffer.concat([
      opened.update(sealed.subarray(0, -16)),
      opened.final(),
    ]);
    return plain.subarray(0, plain.lastIndexOf(2)).toString("utf8");
  }
}
