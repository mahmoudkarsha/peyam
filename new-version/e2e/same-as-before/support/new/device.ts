// A connected device of the new version: a Socket.IO connection. It keeps what arrives until a test takes it. What
// isn't sent over the live connection any more (`contract-rules.md`, decision 5) goes over HTTP with the same login.
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { io, type Socket } from "socket.io-client";
import type * as W from "../world.ts";
import { callsOf, joined, type NewConnection } from "./calls.ts";
import { heard, type Place } from "./events.ts";
import type { Session } from "./http.ts";
import { idOf, refusal, type Words } from "./refusals.ts";
import * as shape from "./shapes.ts";

/** How long something that should arrive may take, and how long nothing must arrive. The same as for the old version. */
const PATIENCE = 10_000;
const QUIET = 600;

type Answer = {
  ok: boolean;
  problem?: { status: number; code: string };
  message?: shape.NewMessage;
  connection?: NewConnection;
};

/** One live connection of the new version. */
export class NewDevice implements W.Device {
  readonly #socket: Socket;
  readonly #session: Session;
  readonly #calls: ReturnType<typeof callsOf>;
  readonly #place: Place = { organization: "" };
  readonly #waiting = new Set<() => void>();
  #heard: W.Heard[] = [];
  #cut = false;

  private constructor(session: Session, url: string, ticket: string) {
    this.#session = session;
    this.#calls = callsOf(session);
    const { "x-forwarded-for": address = "", origin } = session.credentials();
    this.#socket = io(url, {
      path: "/v1/live",
      transports: ["websocket"],
      auth: { ticket },
      extraHeaders: {
        "x-forwarded-for": address,
        ...(origin === undefined ? {} : { origin }),
      },
      reconnection: false,
      forceNew: true,
    });
    this.#socket.on(
      "READY",
      ({ organizationId }: { organizationId: string }) => {
        this.#place.organization = organizationId;
      },
    );
    this.#socket.onAny((name: string, body: unknown) => {
      const news = heard(name, body, this.#place);
      if (news !== undefined) this.#heard.push(news);
      for (const wake of this.#waiting) wake();
    });
    this.#socket.on("disconnect", () => {
      this.#cut = true;
    });
  }

  /** Gets a ticket, connects with it, and waits until the version says that it is ready. */
  static async open(session: Session): Promise<NewDevice> {
    const { url, ticket } = await session.call<{ url: string; ticket: string }>(
      "POST",
      "/v1/live-tickets",
    );
    const device = new NewDevice(session, url, ticket);
    await device.#ready();
    return device;
  }

  async #ready(): Promise<void> {
    const refused = new Promise<never>((_, reject) => {
      this.#socket.once(
        "connect_error",
        (error: Error & { data?: { status: number } }) => {
          reject(
            error.data === undefined
              ? error
              : refusal(error.data.status, error.data),
          );
        },
      );
    });
    const late = sleep(PATIENCE, undefined, { ref: false }).then(() => {
      throw new Error("the new version never said READY");
    });
    await Promise.race([once(this.#socket as never, "READY"), refused, late]);
  }

  async hears<T extends W.Heard["type"]>(
    type: T,
    fits: (heard: W.HeardOf<T>) => boolean = () => true,
  ): Promise<W.HeardOf<T>> {
    const deadline = Date.now() + PATIENCE;
    while (Date.now() < deadline) {
      const at = this.#heard.findIndex(
        (h) => h.type === type && fits(h as W.HeardOf<T>),
      );
      if (at >= 0) return this.#heard.splice(at, 1)[0] as W.HeardOf<T>;
      await this.#news(deadline - Date.now());
    }
    throw new Error(
      `heard no ${type}; heard: ${this.#heard.map((h) => h.type).join(", ")}`,
    );
  }

  async hearsNothing<T extends W.Heard["type"]>(
    type: T,
    fits: (heard: W.HeardOf<T>) => boolean = () => true,
  ): Promise<void> {
    await sleep(QUIET);
    const found = this.#heard.find(
      (h) => h.type === type && fits(h as W.HeardOf<T>),
    );
    if (found !== undefined) throw new Error(`heard ${JSON.stringify(found)}`);
  }

  forget(): void {
    this.#heard = [];
  }

  async isCutOff(): Promise<void> {
    const deadline = Date.now() + PATIENCE;
    while (!this.#cut && Date.now() < deadline) await sleep(50);
    if (!this.#cut) throw new Error("the connection is still open");
  }

  async disconnect(): Promise<void> {
    this.#socket.disconnect();
    await sleep(100);
  }

  async send(conversationId: string, draft: W.Draft) {
    const { kind = "text", text, file, replyTo, key } = draft;
    const answer = await this.#ask("MESSAGE_SEND", {
      conversationId,
      message: {
        clientMessageId: key === undefined ? randomUUID() : idOf(key),
        type: kind.toUpperCase(),
        text,
        fileId: file,
        replyToMessageId: replyTo,
      },
    });
    return shape.message(answer.message as shape.NewMessage);
  }

  async edit(message: string, text: string) {
    await this.#session.call("PATCH", `/v1/messages/${message}`, { text });
  }

  async delete(message: string) {
    await this.#session.call("DELETE", `/v1/messages/${message}`);
  }

  async markDelivered(conversationId: string, deliveredNumber: number) {
    const receipt = { deliveredNumber };
    await this.#tell("RECEIPT_SEND", { conversationId, receipt });
  }

  async markRead(conversationId: string, readNumber: number) {
    const receipt = { readNumber };
    await this.#tell("RECEIPT_SEND", { conversationId, receipt });
  }

  async typing(conversationId: string, typing: boolean) {
    await this.#tell("TYPING_SEND", { conversationId, typing });
  }

  async nudge(conversationId: string) {
    await this.#ask("POKE_SEND", { conversationId });
  }

  async whoIsOnline(people: string[]) {
    const { items } = await this.#session.call<{
      items: { userId: string; online: boolean; lastSeenAt?: string }[];
    }>("GET", `/v1/presences?${people.map((id) => `userId=${id}`).join("&")}`);
    return items.map((p) => ({
      person: p.userId,
      online: p.online,
      lastSeen: p.lastSeenAt ?? null,
    }));
  }

  async call(conversationId: string, video: boolean) {
    // The old version said CALL_NOT_FOUND here to who isn't in the conversation.
    const words: Words = { CONVERSATION_NOT_FOUND: "no-such-call" };
    return joined(await this.#start(conversationId, video, words));
  }

  /** `CALL_START` makes the call and `CALL_OFFER` lets it ring (decision 12). It was one message before. */
  async ring(conversationId: string, call: { video: boolean; offer: string }) {
    const { callId, route } = await this.#start(conversationId, call.video);
    try {
      await this.#ask("CALL_OFFER", { callId, offer: call.offer });
    } catch (error) {
      // An app that can't take the way of the server leaves the call again.
      if (route === "MEDIA_SERVER") await this.hangUp(callId);
      throw error;
    }
    return callId;
  }

  async answer(call: string, answer: string) {
    await this.#ask("CALL_ANSWER", { callId: idOf(call), answer });
  }

  async sendRoute(call: string, route: string) {
    const candidate = { candidate: route, sdpMid: "0", sdpMLineIndex: 0 };
    await this.#tell("ICE_CANDIDATE_SEND", { callId: idOf(call), candidate });
  }

  async reject(call: string) {
    await this.#tell("CALL_REJECT", { callId: idOf(call) });
  }

  async hangUp(call: string) {
    await this.#tell("CALL_HANG_UP", { callId: idOf(call) });
  }

  async join(call: string) {
    return this.#calls.joinCall(call);
  }

  async shareScreen(call: string, active: boolean) {
    await this.#ask("SCREEN_SHARING_SEND", { callId: idOf(call), active });
  }

  async mute(
    call: string,
    person: string,
    what: "microphone" | "camera" | "screen",
  ) {
    await this.#calls.muteInCall(call, person, what);
  }

  async removeFromCall(call: string, person: string) {
    await this.#calls.removeFromCall(call, person);
  }

  async endForAll(call: string) {
    await this.#calls.endCallForAll(call);
  }

  async #start(
    conversationId: string,
    video: boolean,
    words: Words = {},
  ): Promise<NewConnection> {
    const body = { conversationId, video };
    const answer = await this.#ask("CALL_START", body, words);
    return answer.connection as NewConnection;
  }

  async #ask(type: string, body: unknown, words: Words = {}): Promise<Answer> {
    const answer = (await this.#socket
      .timeout(PATIENCE)
      .emitWithAck(type, body)) as Answer;
    if (answer.ok) return answer;
    throw refusal(answer.problem?.status ?? 0, answer.problem, words);
  }

  /** What the old version gave no answer to. The new one does, and the language of the tests has no word for it. */
  async #tell(type: string, body: unknown): Promise<void> {
    const { problem } = (await this.#socket
      .timeout(PATIENCE)
      .emitWithAck(type, body)) as Answer;
    // A crash is never silent.
    if (problem?.status === 500) throw refusal(500, problem);
  }

  async #news(within: number): Promise<void> {
    let wake = (): void => undefined;
    const arrived = new Promise<void>((resolve) => {
      wake = resolve;
      this.#waiting.add(wake);
    });
    await Promise.race([arrived, sleep(Math.min(Math.max(within, 0), 200))]);
    this.#waiting.delete(wake);
  }
}
