import { createVerify, generateKeyPairSync, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PushServer } from "../../../../../../../../test/support/push/push-server.js";
import type { PushNotice } from "../../../domain/push-notice.js";
import type { PushRegistration } from "../../../domain/push-registration.js";
import { firebaseMessage } from "./firebase-message.js";
import { FirebasePush } from "./firebase-push.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const TOKEN = { status: 200, body: { access_token: "google-token" } };

let server: PushServer;
beforeEach(async () => {
  server = await new PushServer().open();
});
afterEach(async () => server.close());

const phone = (platform: "ANDROID" | "IOS" = "ANDROID"): PushRegistration => ({
  id: randomUUID(),
  userId: randomUUID(),
  sessionId: randomUUID(),
  platform,
  address: "the-token-of-the-phone",
});
const until = new Date(Date.now() + 45_000);
const ringing: PushNotice = {
  data: {
    type: "CALL_RINGING",
    organizationId: "o",
    conversationId: "c",
    callId: "1",
    route: "DIRECT",
    video: true,
    recorded: false,
    callerName: "Mia",
  },
  tag: "call-1",
  until,
  isUrgent: true,
};
const written: PushNotice = {
  data: {
    type: "MESSAGE_CREATED",
    organizationId: "o",
    conversationId: "c",
    messageId: "m",
  },
  shown: { title: "Mia", body: "Hello" },
  tag: "conversation-c",
  until,
  isUrgent: false,
};
const firebase = (timeoutMs = 2000) =>
  new FirebasePush({
    account: {
      projectId: "example",
      clientEmail: "push@example.test",
      privateKey: privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString(),
      tokenUrl: `${server.address}/token`,
    },
    baseUrl: server.address,
    timeoutMs,
  });
const answerWith = (status: number, errorCode?: string) => {
  server.answers.push(
    ["/token", TOKEN],
    ["/v1", { status, body: { error: { details: [{ errorCode }] } } }],
  );
};
const sentTo = (start: string) =>
  server.arrived.filter(({ path }) => path.startsWith(start));

describe("a message for Firebase", () => {
  it("is only for the app when a phone rings, and wakes it", () => {
    expect(firebaseMessage(phone(), ringing)).toEqual({
      token: "the-token-of-the-phone",
      data: {
        type: "CALL_RINGING",
        organizationId: "o",
        conversationId: "c",
        callId: "1",
        route: "DIRECT",
        video: "true",
        recorded: "false",
        callerName: "Mia",
      },
      android: { priority: "HIGH", ttl: "45s", collapse_key: "call-1" },
    });
  });

  it("is seen on an iPhone, which doesn't ring for it", () => {
    const shownOnIphone = { title: "Mia", body: "📞 Call" };

    expect(
      firebaseMessage(phone("IOS"), { ...ringing, shownOnIphone }),
    ).toMatchObject({
      notification: shownOnIphone,
      apns: { headers: { "apns-priority": "10", "apns-push-type": "alert" } },
    });
    expect(
      firebaseMessage(phone(), { ...ringing, shownOnIphone }),
    ).not.toHaveProperty("notification");
  });

  it("is silent on an iPhone when there is nothing to read", () => {
    const ended: PushNotice = {
      ...ringing,
      data: { type: "CALL_ENDED", callId: "1" },
    };

    expect(firebaseMessage(phone("IOS"), ended)).toMatchObject({
      apns: {
        headers: { "apns-priority": "5", "apns-push-type": "background" },
        payload: { aps: { "content-available": 1 } },
      },
    });
  });

  it("shows who wrote", () => {
    expect(firebaseMessage(phone(), written)).toMatchObject({
      notification: written.shown,
      android: {
        priority: "NORMAL",
        notification: { channel_id: "messages", tag: "conversation-c" },
      },
    });
    expect(firebaseMessage(phone("IOS"), written)).toMatchObject({
      notification: written.shown,
      apns: {
        headers: { "apns-priority": "10", "apns-push-type": "alert" },
        payload: { aps: { sound: "default", "thread-id": "conversation-c" } },
      },
    });
  });
});

describe("sending", () => {
  it("asks Google once for a token, signed by the service account", async () => {
    server.answers.push(["/token", TOKEN], ["/v1", { status: 200, body: {} }]);
    const push = firebase();

    const deliveries = await Promise.all([
      push.send(phone(), written),
      push.send(phone(), ringing),
    ]);

    expect(deliveries).toEqual(["SENT", "SENT"]);
    const [asked, ...more] = sentTo("/token");
    expect(more).toEqual([]);
    const form = new URLSearchParams(asked?.body.toString());
    const [head, claims, signature = ""] = (form.get("assertion") ?? "").split(
      ".",
    );
    const verify = createVerify("RSA-SHA256").update(
      `${String(head)}.${String(claims)}`,
    );
    expect(verify.verify(publicKey, signature, "base64url")).toBe(true);
    const [first] = sentTo("/v1");
    expect(first?.path).toBe("/v1/projects/example/messages:send");
    expect(first?.headers.authorization).toBe("Bearer google-token");
  });

  it.each([
    [404, "UNREGISTERED", "GONE"],
    [403, "SENDER_ID_MISMATCH", "GONE"],
    [400, "INVALID_ARGUMENT", "REFUSED"],
    [429, "QUOTA_EXCEEDED", "LATER"],
    [503, "UNAVAILABLE", "LATER"],
    [401, undefined, "LATER"],
  ])("understands %s %s as %s", async (status, code, delivery) => {
    answerWith(status, code);

    expect(await firebase().send(phone(), written)).toBe(delivery);
  });

  it("asks for a new token after the old one isn't taken", async () => {
    answerWith(401);
    const push = firebase();

    await push.send(phone(), written);
    await push.send(phone(), written);

    expect(sentTo("/token")).toHaveLength(2);
  });

  it("gives up when nobody answers, and tries no more for a while", async () => {
    server.answers.push(["/token", TOKEN], ["/v1", undefined]);
    const push = firebase(100);

    for (let time = 0; time < 6; time += 1)
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      expect(await push.send(phone(), written)).toBe("LATER");

    expect(sentTo("/v1")).toHaveLength(5);
  });

  it("waits when Google gives no token", async () => {
    server.answers.push(["/token", { status: 400 }]);

    expect(await firebase().send(phone(), written)).toBe("LATER");
    expect(sentTo("/v1")).toEqual([]);
  });
});

it("is off without a service account", async () => {
  const off = new FirebasePush({});

  expect(off.isOn).toBe(false);
  expect(await off.send(phone(), written)).toBe("REFUSED");
});
