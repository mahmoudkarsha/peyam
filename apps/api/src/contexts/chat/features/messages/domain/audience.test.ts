import { expect, it } from "vitest";
import type { StoredMessage } from "../../../shared/message.js";
import { audienceOf, isForEverybody } from "./audience.js";

const message = (number: number, quoted?: number): StoredMessage => ({
  id: "message",
  clientMessageId: "client",
  conversationId: "conversation",
  number,
  senderUserId: "early",
  type: "TEXT",
  ...(quoted !== undefined && {
    quote: {
      id: "quoted",
      number: quoted,
      senderUserId: "early",
      type: "TEXT",
      isDeleted: false,
    },
  }),
  createdAt: new Date(),
  changedAt: new Date(),
});
const readers = [
  { userId: "early", joinedNumber: 0 },
  { userId: "late", joinedNumber: 5 },
];

it("leaves out whoever joined after the message", () => {
  expect(audienceOf(readers, message(5))).toEqual({
    whole: ["early"],
    withoutQuote: [],
  });
  expect(audienceOf(readers, message(6)).whole).toEqual(["early", "late"]);
});

it("hides a quote from whoever joined after what it quotes", () => {
  expect(audienceOf(readers, message(7, 5))).toEqual({
    whole: ["early"],
    withoutQuote: ["late"],
  });
  expect(audienceOf(readers, message(8, 6)).withoutQuote).toEqual([]);
});

it("knows when nobody has to be left out", () => {
  expect(isForEverybody(message(6), 5)).toBe(true);
  expect(isForEverybody(message(5), 5)).toBe(false);
  expect(isForEverybody(message(7, 5), 5)).toBe(false);
});
