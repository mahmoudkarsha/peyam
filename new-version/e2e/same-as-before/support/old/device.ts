// A connected device of the old version: a Socket.IO connection. It keeps what arrives until a test takes it.
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { io, type Socket } from "socket.io-client";
import {
  type Device,
  type Draft,
  type Heard,
  type HeardOf,
  Refused,
} from "../world.ts";
import { EVENTS } from "./events.ts";
import type { Session } from "./http.ts";
import { liveRefusal, refusal } from "./refusals.ts";
import * as shape from "./shapes.ts";

/** How long something that should arrive may take, and how long nothing must arrive. */
const PATIENCE = 10_000;
const QUIET = 600;
/** The media server takes its time to say that it has no recorder. */
const SLOW = 120_000;

type Ack<T> =
  | { ok: true; data?: T; message?: shape.OldMessage }
  | { ok: false; error: string; code?: string; callId?: string };

interface OldJoined {
  callId: string;
  conversationId: string;
  mode: string;
  video: boolean;
  recorded: boolean;
  sfu: { url: string; token: string } | null;
}

/** Renames the way into a call. */
export type Joiner = (old: OldJoined) => import("../world.ts").Joined;

/** One live connection of the old version. */
export class OldDevice implements Device {
  readonly #socket: Socket;
  readonly #joined: Joiner;
  #heard: Heard[] = [];
  #cut = false;
  readonly #waiting = new Set<() => void>();

  constructor(session: Session, joined: Joiner) {
    this.#joined = joined;
    const phone = session.device === "phone";
    this.#socket = io(session.base, {
      path: "/socket.io",
      transports: ["websocket"],
      auth: { callProtocol: 2, ...(phone ? { token: session.token } : {}) },
      extraHeaders: phone ? {} : session.credentials(),
      reconnection: false,
      forceNew: true,
    });
    this.#socket.onAny((name: string, payload: unknown) => {
      const read = EVENTS[name];
      if (read !== undefined) this.#heard.push(read(payload as never));
      for (const wake of this.#waiting) wake();
    });
    this.#socket.on("disconnect", () => {
      this.#cut = true;
    });
  }

  /** Waits until the version has let this device into its rooms. */
  async open(person: string): Promise<this> {
    await new Promise<void>((resolve, reject) => {
      this.#socket.once("connect", resolve);
      this.#socket.once(
        "connect_error",
        (error: Error & { data?: { code?: string } }) => {
          const status = error.data?.code === "UNAUTHORIZED" ? 401 : 403;
          reject(refusal(status, { code: error.data?.code }));
        },
      );
    });
    for (let tries = 0; tries < 40; tries++) {
      const [own] = await this.whoIsOnline([person]);
      if (own?.online === true) break;
      await sleep(50);
    }
    await sleep(150);
    return this;
  }

  async hears<T extends Heard["type"]>(
    type: T,
    fits: (heard: HeardOf<T>) => boolean = () => true,
  ): Promise<HeardOf<T>> {
    const deadline =
      Date.now() + (type.startsWith("recording") ? SLOW : PATIENCE);
    while (Date.now() < deadline) {
      const at = this.#heard.findIndex(
        (h) => h.type === type && fits(h as HeardOf<T>),
      );
      if (at >= 0) return this.#heard.splice(at, 1)[0] as HeardOf<T>;
      await this.#news(deadline - Date.now());
    }
    throw new Error(
      `heard no ${type}; heard: ${this.#heard.map((h) => h.type).join(", ")}`,
    );
  }

  async hearsNothing<T extends Heard["type"]>(
    type: T,
    fits: (heard: HeardOf<T>) => boolean = () => true,
  ): Promise<void> {
    await sleep(QUIET);
    const found = this.#heard.find(
      (h) => h.type === type && fits(h as HeardOf<T>),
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

  async send(conversation: string, draft: Draft) {
    const { kind, text, file, replyTo, key } = draft;
    const answer = await this.#ask<never>("message:send", {
      uid: key ?? randomUUID(),
      conversationId: conversation,
      type: kind ?? "text",
      text,
      fileId: file,
      replyToId: replyTo,
    });
    return shape.message(answer.message as shape.OldMessage);
  }

  async edit(message: string, text: string) {
    await this.#ask("message:edit", { messageId: message, text });
  }

  async delete(message: string) {
    await this.#ask("message:delete", { messageId: message });
  }

  async markDelivered(conversationId: string, seq: number) {
    await this.#tell("receipt:delivered", { conversationId, seq });
  }

  async markRead(conversationId: string, seq: number) {
    await this.#tell("receipt:read", { conversationId, seq });
  }

  async typing(conversationId: string, typing: boolean) {
    await this.#tell("typing", { conversationId, typing });
  }

  async nudge(conversationId: string) {
    await this.#ask("poke", { conversationId });
  }

  async whoIsOnline(people: string[]) {
    const answer = await this.#ask<
      { userId: string; online: boolean; lastSeen: string | null }[]
    >("presence:query", {
      userIds: people,
    });
    return (answer.data ?? []).map((p) => ({
      person: p.userId,
      online: p.online,
      lastSeen: p.lastSeen,
    }));
  }

  async call(conversationId: string, video: boolean) {
    const answer = await this.#ask<OldJoined>("call:start", {
      conversationId,
      video,
    });
    return this.#joined(answer.data as OldJoined);
  }

  async ring(conversationId: string, call: { video: boolean; offer: string }) {
    const sent = { conversationId, video: call.video, sdp: call.offer };
    const answer = await this.#ask<{ callId: string }>("call:invite", sent);
    return answer.data?.callId ?? "";
  }

  async answer(callId: string, sdp: string) {
    await this.#ask("call:answer", { callId, sdp });
  }

  async sendRoute(callId: string, route: string) {
    await this.#tell("call:ice", {
      callId,
      candidate: { candidate: route, sdpMid: "0", sdpMLineIndex: 0 },
    });
  }

  async reject(callId: string) {
    await this.#tell("call:reject", { callId });
  }

  async hangUp(callId: string) {
    await this.#tell("call:end", { callId });
  }

  async join(callId: string) {
    const answer = await this.#ask<OldJoined>("call:join", { callId });
    return this.#joined(answer.data as OldJoined);
  }

  async shareScreen(callId: string, active: boolean) {
    await this.#ask("call:screen", { callId, active });
  }

  async mute(
    callId: string,
    userId: string,
    what: "microphone" | "camera" | "screen",
  ) {
    const kind = { microphone: "audio", camera: "video", screen: "screen" }[
      what
    ];
    await this.#ask("call:mute", { callId, userId, kind });
  }

  async removeFromCall(callId: string, userId: string) {
    await this.#ask("call:remove", { callId, userId });
  }

  async endForAll(callId: string) {
    await this.#ask("call:end-all", { callId });
  }

  async #ask<T>(
    event: string,
    payload: object,
  ): Promise<Extract<Ack<T>, { ok: true }>> {
    if (this.#cut)
      throw new Refused("not-signed-in", "the connection is closed");
    const answer = (await this.#socket
      .timeout(PATIENCE)
      .emitWithAck(event, payload)) as Ack<T>;
    if (!answer.ok) throw liveRefusal(answer);
    return answer;
  }

  /** A message without an answer. The pause lets the version act before the next one arrives. */
  async #tell(event: string, payload: object): Promise<void> {
    this.#socket.emit(event, payload);
    await sleep(150);
  }

  #news(timeout: number): Promise<void> {
    return new Promise((resolve) => {
      const wake = (): void => {
        clearTimeout(timer);
        this.#waiting.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, timeout);
      this.#waiting.add(wake);
    });
  }
}
