import { createECDH, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { TestBrowser } from "../../../test/support/push/browser.js";
import { readFirebaseAccount } from "./firebase-account.js";
import { isBrowserKeys, isVapidPair } from "./vapid-keys.js";

const pair = () => {
  const own = createECDH("prime256v1");
  return {
    publicKey: own.generateKeys().toString("base64url"),
    privateKey: own.getPrivateKey().toString("base64url").padStart(43, "A"),
  };
};

describe("isVapidPair", () => {
  it("takes two keys that belong together", () => {
    const { publicKey, privateKey } = pair();

    expect(isVapidPair(publicKey, privateKey)).toBe(true);
  });

  it("refuses the keys of two pairs, and anything else", () => {
    const { publicKey, privateKey } = pair();

    expect(isVapidPair(pair().publicKey, privateKey)).toBe(false);
    expect(isVapidPair(publicKey, "")).toBe(false);
    expect(isVapidPair("x", privateKey)).toBe(false);
    expect(isVapidPair(publicKey, "A".repeat(43))).toBe(false);
  });
});

describe("isBrowserKeys", () => {
  it("takes what a browser makes", () => {
    const { p256dh, auth } = new TestBrowser().keys;

    expect(isBrowserKeys(p256dh, auth)).toBe(true);
  });

  it.each([
    ["no point of the curve", "B".repeat(87), new TestBrowser().keys.auth],
    ["a short point", "BAAA", new TestBrowser().keys.auth],
    ["a short secret", new TestBrowser().keys.p256dh, "AAAA"],
  ])("refuses %s", (_, publicKey, secret) => {
    expect(isBrowserKeys(publicKey, secret)).toBe(false);
  });
});

describe("readFirebaseAccount", () => {
  const privateKey = generateKeyPairSync("rsa", { modulusLength: 2048 })
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString();
  const file = {
    project_id: "example",
    client_email: "push@example.test",
    private_key: privateKey,
  };

  it("reads the file, and the base64 of it", () => {
    const text = JSON.stringify(file);
    const account = {
      projectId: "example",
      clientEmail: "push@example.test",
      privateKey,
      tokenUrl: "https://oauth2.googleapis.com/token",
    };

    expect(readFirebaseAccount(text)).toEqual(account);
    expect(readFirebaseAccount(Buffer.from(text).toString("base64"))).toEqual(
      account,
    );
  });

  it.each([
    ["no JSON", "{"],
    ["a text", "nothing"],
    ["null", Buffer.from("null").toString("base64")],
    ["a missing field", JSON.stringify({ ...file, project_id: undefined })],
    ["a wrong key", JSON.stringify({ ...file, private_key: "key" })],
    ["a wrong address", JSON.stringify({ ...file, token_uri: "google" })],
  ])("refuses %s", (_, text) => {
    expect(readFirebaseAccount(text)).toBeUndefined();
  });
});
