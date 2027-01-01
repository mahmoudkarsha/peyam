import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { WEB } from "../../support/requests.js";

const LOGIN = "/api/auth/sign-in/email";

let test: TestApp;
let port: number;
beforeAll(async () => {
  test = await startApp({ receives: false });
  await test.app.listen(0);
  port = (test.app.getHttpServer().address() as AddressInfo).port;
});
afterAll(async () => test.app.close());

const bodyOf = (bytes: number) =>
  JSON.stringify({ email: "mia@example.test", password: "x".repeat(bytes) });

/** Sends a body without its size: in pieces, or with a size that is given. */
async function send(headers: Record<string, string>, body: string) {
  return new Promise<{ status: number; code: string | undefined }>(
    (resolve, reject) => {
      const sent = request(
        {
          port,
          path: LOGIN,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: WEB,
            ...headers,
          },
        },
        (answer) => {
          let text = "";
          answer.setEncoding("utf8");
          answer.on("data", (part: string) => (text += part));
          answer.on("end", () => {
            const { code } = JSON.parse(text) as { code?: string };
            resolve({ status: answer.statusCode ?? 0, code });
          });
        },
      );
      sent.on("error", reject);
      sent.end(body);
    },
  );
}

const REFUSED = { status: 400, code: "VALIDATION_FAILED" };
const sized = (body: string) => ({
  "Content-Length": String(Buffer.byteLength(body)),
});

it("refuses a large body before the login library reads it", async () => {
  const [small, large] = [bodyOf(100), bodyOf(100_001)];

  // Read, and found wrong.
  expect((await send(sized(small), small)).status).toBe(401);
  expect(await send(sized(large), large)).toEqual(REFUSED);
});

it("refuses a body that doesn't say how large it is", async () => {
  const chunked = { "Transfer-Encoding": "chunked" };

  expect(await send(chunked, bodyOf(100))).toEqual(REFUSED);
  expect(await send(chunked, bodyOf(1_000_000))).toEqual(REFUSED);
});
