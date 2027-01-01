import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  openLiveConnection,
  type LiveConnection,
  type LiveState,
} from "../../../src/shared/live/connection";
import { problem } from "../../support/answers";
import { server } from "../../support/server";
import { sockets } from "../../support/socket";

vi.mock("socket.io-client", () => import("../../support/socket"));

let connection: LiveConnection;
let isOpen = false;
let tickets = 0;

beforeEach(() => {
  sockets.length = 0;
  tickets = 0;
  server.use(
    http.post("*/v1/live-tickets", () => {
      tickets += 1;
      return HttpResponse.json(
        { url: "http://live.test", ticket: `t${String(tickets)}` },
        { status: 201 },
      );
    }),
  );
});
afterEach(() => {
  if (isOpen) connection.stop();
});

function connect() {
  const states: LiveState[] = [];
  isOpen = true;
  connection = openLiveConnection({
    onState: (state) => states.push(state),
    onEvent: () => undefined,
  });
  return { states, last: () => states.at(-1) };
}

const socket = (count: number) =>
  vi.waitFor(
    () => {
      expect(sockets).toHaveLength(count);
      return sockets[count - 1] as (typeof sockets)[number];
    },
    { timeout: 5_000 },
  );

describe("the live connection", () => {
  it("takes a new ticket for every connection, and connects again by itself", async () => {
    const { last } = connect();
    const first = await socket(1);
    expect(first.options).toMatchObject({
      path: "/v1/live",
      auth: { ticket: "t1" },
    });
    await expect(connection.send("TYPING_SEND", {} as never)).rejects.toThrow();
    first.receive("READY");
    expect(last()).toEqual({ status: "online" });
    expect(connection.isOnline()).toBe(true);

    first.drop();

    expect(last()).toEqual({ status: "offline" });
    expect((await socket(2)).options.auth.ticket).toBe("t2");
  });

  it("answers what is sent with ok or with the refusal", async () => {
    connect();
    const first = await socket(1);
    first.receive("READY");
    await expect(
      connection.send("TYPING_SEND", {} as never),
    ).resolves.toMatchObject({ ok: true });
    first.answer = () => ({ ok: false, problem: { code: "RATE_LIMITED" } });
    await expect(
      connection.send("TYPING_SEND", {} as never),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("stays closed after an end that says why, until it is asked to try again", async () => {
    const { last } = connect();
    const first = await socket(1);

    first.receive("ENDED", { reason: "SIGNED_IN_ELSEWHERE" });
    first.drop();

    expect(last()).toEqual({
      status: "ended",
      reason: "SIGNED_IN_ELSEWHERE",
    });
    expect(first.isClosed).toBe(true);
    connection.retry();
    await socket(2);
  });

  it("stops at a no of the server", async () => {
    const { last } = connect();
    const first = await socket(1);
    first.listeners.get("connect_error")?.({
      data: { code: "ORGANIZATION_SUSPENDED" },
    });
    expect(last()).toEqual({
      status: "refused",
      code: "ORGANIZATION_SUSPENDED",
    });

    server.use(http.post("*/v1/live-tickets", () => problem(403, "FORBIDDEN")));
    connection.retry();
    await vi.waitFor(() => {
      expect(last()).toEqual({ status: "refused", code: "FORBIDDEN" });
    });
  });
});
