import { EventEmitter } from "node:events";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  MAX_MESSAGES,
  MAX_UNREAD,
  MAX_WAITING,
  Traffic,
  type TrafficActions,
} from "./traffic.js";

let wire: EventEmitter;
let traffic: Traffic;
let actions: { [name in keyof TrafficActions]: ReturnType<typeof vi.fn> };
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["performance"] });
  wire = new EventEmitter();
  actions = { flooded: vi.fn(), stuck: vi.fn() };
  traffic = new Traffic(wire, actions as unknown as TrafficActions);
});
afterEach(() => {
  vi.useRealTimers();
});

const receive = (count: number, size = 1) => {
  for (let at = 0; at < count; at++)
    wire.emit("packet", { data: "x".repeat(size) });
};

it("lets through as many messages as the contract allows, and no more", () => {
  receive(MAX_MESSAGES);
  expect(actions.flooded).not.toHaveBeenCalled();

  receive(1);
  expect(actions.flooded).toHaveBeenCalled();
});

it("counts them again after ten seconds", () => {
  receive(MAX_MESSAGES);
  vi.advanceTimersByTime(10_000);

  receive(MAX_MESSAGES);

  expect(actions.flooded).not.toHaveBeenCalled();
});

it("ends a client that sends large messages faster than they are read", () => {
  const half = MAX_UNREAD / 2;
  receive(2, half);
  traffic.allRead();
  receive(2, half);
  expect(actions.flooded).not.toHaveBeenCalled();

  receive(1);
  expect(actions.flooded).toHaveBeenCalled();
});

it("cuts off a client that doesn't read", () => {
  wire.emit("packetCreate", { data: "x".repeat(MAX_WAITING) });
  wire.emit("flush");
  wire.emit("packetCreate", { data: "x".repeat(MAX_WAITING) });
  expect(actions.stuck).not.toHaveBeenCalled();

  wire.emit("packetCreate", { data: "x" });
  expect(actions.stuck).toHaveBeenCalled();
});

it("takes a packet without content", () => {
  wire.emit("packet", {});
  wire.emit("packetCreate", {});

  expect(actions.stuck).not.toHaveBeenCalled();
});
