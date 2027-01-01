import { createECDH, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FindAddresses } from "@/shared/http-calls/host-lookup.js";
import { TestBrowser } from "../../../../../../../../test/support/push/browser.js";
import { PushServer } from "../../../../../../../../test/support/push/push-server.js";
import type { PushNotice } from "../../../domain/push-notice.js";
import type { PushRegistration } from "../../../domain/push-registration.js";
import { WebPush, type WebPushOptions } from "./web-push.js";

const own = createECDH("prime256v1");
const keys = {
  publicKey: own.generateKeys().toString("base64url"),
  privateKey: own.getPrivateKey().toString("base64url").padStart(43, "A"),
  subject: "mailto:push@example.test",
};

let server: PushServer;
beforeEach(async () => {
  server = await new PushServer().open();
});
afterEach(async () => server.close());

const browser = new TestBrowser();
const at = (address: string): PushRegistration => ({
  id: randomUUID(),
  userId: randomUUID(),
  sessionId: randomUUID(),
  platform: "WEB",
  address,
  keys: { publicKey: browser.keys.p256dh, secret: browser.keys.auth },
});
const messageId = randomUUID();
const noticeOf = (): PushNotice => ({
  data: {
    type: "MESSAGE_CREATED",
    organizationId: randomUUID(),
    conversationId: randomUUID(),
    messageId,
  },
  shown: { title: "Team: Mia", body: "👋 سلام" },
  tag: "conversation-1",
  until: new Date(Date.now() + 3_600_000),
  isUrgent: false,
});
/** As on a developer's computer, where the push service is on this computer too. */
const local = (options: Partial<WebPushOptions> = {}) =>
  new WebPush({ keys, allowsPrivateNetwork: true, ...options });

describe("sending", () => {
  it("encrypts for the browser, and signs for the push service", async () => {
    const notice = noticeOf();

    const delivery = await local().send(at(`${server.address}/abc`), notice);

    expect(delivery).toBe("SENT");
    const [{ path, headers, body } = expect.fail()] = server.arrived;
    expect(path).toBe("/abc");
    expect(headers).toMatchObject({
      ttl: "3600",
      urgency: "normal",
      topic: messageId.replaceAll("-", ""),
      "content-encoding": "aes128gcm",
    });
    expect(headers.authorization).toContain(keys.publicKey);
    expect(body.toString("utf8")).not.toContain("Mia");
    expect(browser.open(body)).toEqual({
      ...notice.shown,
      tag: notice.tag,
      data: notice.data,
    });
  });

  it.each([
    [410, "GONE"],
    [404, "GONE"],
    [429, "LATER"],
    [500, "LATER"],
    [403, "REFUSED"],
  ])("understands the answer %s as %s", async (status, delivery) => {
    server.answers.push(["/", { status }]);

    expect(await local().send(at(server.address), noticeOf())).toBe(delivery);
    expect(server.arrived).toHaveLength(1);
  });

  it("follows no redirect", async () => {
    const headers = { Location: `${server.address}/inside` };
    server.answers.push(["/out", { status: 307, headers }]);

    const delivery = await local().send(
      at(`${server.address}/out`),
      noticeOf(),
    );

    expect(delivery).toBe("REFUSED");
    expect(server.arrived.map(({ path }) => path)).toEqual(["/out"]);
  });

  it("gives up when nobody answers, and when nobody is there", async () => {
    server.answers.push(["/", undefined]);
    const push = local({ timeoutMs: 100 });
    const { address } = server;

    expect(await push.send(at(address), noticeOf())).toBe("LATER");
    await server.close();
    expect(await push.send(at(address), noticeOf())).toBe("LATER");
    await server.open();
  });
});

describe("an address that leads inside", () => {
  const push = (find?: FindAddresses) =>
    new WebPush({ keys, ...(find !== undefined && { find }) });

  it.each([
    "http://push.example.com/a",
    "https://push.example.com:8443/a",
    "https://user:password@push.example.com/a",
    "https://127.0.0.1/a",
    "https://2130706433/a",
    "https://10.0.0.7/a",
    "https://169.254.169.254/latest",
    "https://[::1]/a",
    "https://[::ffff:10.0.0.7]/a",
    "ftp://push.example.com/a",
    "nothing",
  ])("is never taken: %s", async (address) => {
    expect(push().mayReach(address)).toBe(false);
    expect(await push().send(at(address), noticeOf())).toBe("GONE");
  });

  it("is found out when the name says so only later", async () => {
    expect(push().mayReach("https://localhost/a")).toBe(true);
    expect(await push().send(at("https://localhost/a"), noticeOf())).toBe(
      "GONE",
    );
  });

  it("connects to the address that was checked", async () => {
    const asked: string[] = [];
    const find: FindAddresses = async (host) => {
      asked.push(host);
      return Promise.resolve([{ address: "127.0.0.1", family: 4 }]);
    };
    const own = new WebPush({ keys, allowsPrivateNetwork: true, find });
    const address = `http://push.example.com:${String(server.port)}/a`;

    expect(await own.send(at(address), noticeOf())).toBe("SENT");
    expect(asked).toEqual(["push.example.com"]);
  });
});

describe("the settings", () => {
  it("switch it on", () => {
    expect(local()).toMatchObject({ isOn: true, publicKey: keys.publicKey });
    expect(new WebPush({})).toMatchObject({ isOn: false });
    expect(new WebPush({}).publicKey).toBeUndefined();
  });

  it("decide about the keys of a browser", () => {
    const { p256dh: publicKey, auth: secret } = browser.keys;

    expect(local().canEncryptFor({ publicKey, secret })).toBe(true);
    expect(local().canEncryptFor({ publicKey: "x", secret })).toBe(false);
  });
});
