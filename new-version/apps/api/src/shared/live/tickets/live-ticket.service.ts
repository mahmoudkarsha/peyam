import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import {
  ForbiddenError,
  UnauthenticatedError,
} from "@/shared/errors/shared-errors.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import {
  ConnectionCheck,
  type LiveLogin,
} from "../connections/connection-check.js";
import { ConnectionRegister } from "../connections/connection-register.js";
import {
  LiveConnectionLimitReachedError,
  LiveUnavailableError,
} from "../live.errors.js";
import { connectionLimitsIn } from "./connection-limits.js";
import { type IssuedTicket, LiveTickets } from "./live-tickets.js";

/** Enough for all devices of somebody whose network comes and goes. */
const TICKETS_PER_MINUTE = 60;

/** Gives a ticket to who may connect. */
@Injectable()
export class LiveTicketService {
  private readonly logger = new Logger(LiveTicketService.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly tickets: LiveTickets,
    private readonly check: ConnectionCheck,
    private readonly register: ConnectionRegister,
    private readonly limiter: RateLimiter,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * @throws ForbiddenError for a super admin, also for one who is a member (ADR 0006).
   * @throws RateLimitedError, LiveConnectionLimitReachedError
   * @throws LiveUnavailableError when Redis is away.
   */
  async issue(caller: MemberCaller): Promise<IssuedTicket> {
    const { id: userId, organizationId, sessionId } = caller;
    if (sessionId === undefined) throw new UnauthenticatedError();
    const login = { userId, organizationId, sessionId };
    await this.limiter.takeOne(`live-ticket:${userId}`, TICKETS_PER_MINUTE);
    const [verdict] = await this.check.look([login]);
    // The guards let them in a moment ago, so what is left is a super admin, or somebody who was removed just now.
    if (verdict === undefined || "ends" in verdict) throw new ForbiddenError();
    try {
      await this.refuseTooMany(login);
      return await this.tickets.issue(login);
    } catch (error) {
      if (error instanceof LiveConnectionLimitReachedError) throw error;
      this.logger.warn({ err: error }, "there are no live tickets now");
      throw new LiveUnavailableError({ cause: error });
    }
  }

  private async refuseTooMany(login: LiveLogin): Promise<void> {
    const open = await this.register.count(login);
    const most = connectionLimitsIn(this.config);
    if (
      open.ofPerson >= most.ofPerson ||
      open.ofOrganization >= most.ofOrganization
    )
      throw new LiveConnectionLimitReachedError();
  }
}
