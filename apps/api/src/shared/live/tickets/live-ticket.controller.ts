import { Controller, Post, Res } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Response } from "express";
import type { Env } from "@/config/env.schema.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LIVE_PATH } from "../live-message.js";
import { LiveTicketService } from "./live-ticket.service.js";

/** A ticket, as the contract describes it. */
export interface LiveTicketResponse {
  /** Without the path: Socket.IO would take that for a namespace. */
  url: string;
  ticket: string;
  expiresAt: string;
}

/** `/v1/live-tickets`: the first step to a live connection (ADR 0004). */
@Controller("v1/live-tickets")
export class LiveTicketController {
  constructor(
    private readonly tickets: LiveTicketService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Gives a ticket for one connection. */
  @Needs("message:read")
  @Post()
  async create(
    @CurrentMember() caller: MemberCaller,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LiveTicketResponse> {
    const { ticket, expiresAt } = await this.tickets.issue(caller);
    // Nobody can look at a ticket again, so this is what it opens.
    response.location(LIVE_PATH);
    return {
      url: new URL(this.config.get("PUBLIC_URL", { infer: true })).origin,
      ticket,
      expiresAt: expiresAt.toISOString(),
    };
  }
}
