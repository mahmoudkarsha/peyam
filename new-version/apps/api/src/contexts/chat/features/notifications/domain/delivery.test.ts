import { expect, it } from "vitest";
import { deliveryOfStatus, secondsUntil } from "./delivery.js";

it.each([
  [200, "SENT"],
  [201, "SENT"],
  [302, "REFUSED"],
  [400, "REFUSED"],
  [403, "REFUSED"],
  [404, "GONE"],
  [410, "GONE"],
  [413, "REFUSED"],
  [429, "LATER"],
  [503, "LATER"],
])("the status %s means %s", (status, delivery) => {
  expect(deliveryOfStatus(status)).toBe(delivery);
});

it("keeps a notification for at least a second", () => {
  const now = new Date("2027-01-01T12:00:00Z");

  expect(secondsUntil(new Date("2027-01-01T12:00:45Z"), now)).toBe(45);
  expect(secondsUntil(new Date("2027-01-01T11:00:00Z"), now)).toBe(1);
});
