import { createHash, randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";
import type { LiveLogin } from "../connections/connection-check.js";

/** As long as a ticket works (API-LIVE-01a). */
const TICKET_MS = 60_000;
/** 32 bytes in base64url. */
const FORM = /^[\w-]{43}$/;

/** A new ticket. */
export interface IssuedTicket {
  readonly ticket: string;
  readonly expiresAt: Date;
}

/** The tickets that open a live connection. Each works once and for one minute, and Redis has only its hash. */
@Injectable()
export class LiveTickets {
  constructor(@Inject(MEMORY_STORE) private readonly store: Redis) {}

  /**
   * Who asks has checked the login, the permission and the limits.
   *
   * @throws Error when Redis is away.
   */
  async issue({
    userId,
    organizationId,
    sessionId,
  }: LiveLogin): Promise<IssuedTicket> {
    const ticket = randomBytes(32).toString("base64url");
    const login: LiveLogin = { userId, organizationId, sessionId };
    const expiresAt = new Date(Date.now() + TICKET_MS);
    await this.store.set(keyOf(ticket), JSON.stringify(login), "PX", TICKET_MS);
    return { ticket, expiresAt };
  }

  /**
   * Reads and removes it in one step, so that of two connections at once only one gets it.
   *
   * @param ticket - What a stranger sent.
   * @throws Error when Redis is away.
   */
  async take(ticket: unknown): Promise<LiveLogin | undefined> {
    if (typeof ticket !== "string" || !FORM.test(ticket)) return undefined;
    const stored = await this.store.getdel(keyOf(ticket));
    return stored === null ? undefined : (JSON.parse(stored) as LiveLogin);
  }
}

function keyOf(ticket: string): string {
  return `live:ticket:${createHash("sha256").update(ticket).digest("hex")}`;
}
