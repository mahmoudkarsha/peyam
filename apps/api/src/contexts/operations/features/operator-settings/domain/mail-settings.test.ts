import { describe, expect, it } from "vitest";
import {
  checkedOrder,
  passwordChange,
  senderDomain,
  type StoredMailSettings,
} from "./mail-settings.js";

const ORDER = {
  host: "mail.example.com",
  port: 587,
  username: "mailer",
  sender: "hello@example.com",
};
const STORED: StoredMailSettings = { ...ORDER, updatedAt: new Date(0) };

describe("the password", () => {
  it("is set when it is typed in, for any server", () => {
    const order = { ...ORDER, host: "other.example.com", password: "new" };

    expect(passwordChange(order, STORED)).toBe("set");
  });

  it("stays for the same server and username", () => {
    const order = { ...ORDER, sender: "news@example.com" };

    expect(passwordChange(order, STORED)).toBe("unchanged");
  });

  it.each([
    [{ host: "other.example.com" }],
    [{ port: 465 }],
    [{ username: "somebody" }],
  ])("has to be typed in again with %j", (change) => {
    expect(() => passwordChange({ ...ORDER, ...change }, STORED)).toThrow(
      "Enter the password",
    );
  });

  it("has to be typed in the first time", () => {
    expect(() => passwordChange(ORDER, undefined)).toThrow(
      "Enter the password",
    );
  });

  it("goes when the server has no login any more", () => {
    const order = { ...ORDER, username: undefined };

    expect(passwordChange(order, STORED)).toBe("removed");
    expect(passwordChange(order, undefined)).toBe("unchanged");
  });
});

describe("an order", () => {
  it.each([
    "hello@example.com",
    "Peyam <hello@example.com>",
    "Ármanc & Co. <hello@mail.example.com>",
  ])("may come from %s", (sender) => {
    expect(checkedOrder({ ...ORDER, sender }).sender).toBe(sender);
    expect(senderDomain(sender)).toMatch(/example\.com$/);
  });

  it.each([
    "hello",
    "hello@example",
    "a@example.com, b@example.com",
    "A, B <a@example.com>",
    "A\r\nBcc: b@example.com <a@example.com>",
    "<a@example.com>",
    "A <a@example.com> <b@example.com>",
  ])("can't come from %j", (sender) => {
    expect(() => checkedOrder({ ...ORDER, sender })).toThrow("not valid");
  });

  it("compares hosts without capital letters", () => {
    expect(checkedOrder({ ...ORDER, host: "Mail.Example.COM" }).host).toBe(
      "mail.example.com",
    );
  });

  it("has no password without a username", () => {
    const order = { ...ORDER, username: undefined, password: "alone" };

    expect(() => checkedOrder(order)).toThrow("not valid");
  });
});
