import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ModuleRef } from "@nestjs/core";
import type { Socket } from "socket.io";
import type { Env } from "@/config/env.schema.js";
import { suspended } from "@/shared/authentication/organization-standings.js";
import { secondStepRequired } from "@/shared/authentication/second-step.js";
import { DomainError } from "@/shared/errors/domain-error.js";
import { OverloadWatcher } from "@/shared/running/overload/overload-watcher.js";
import { StopSignal } from "@/shared/running/stopping/stop-signal.js";
import { securityEvent } from "@/shared/security-events/security-events.js";
import { ConnectionCheck } from "../connections/connection-check.js";
import { ConnectionRegister } from "../connections/connection-register.js";
import { LiveConnection } from "../connections/live-connection.js";
import { LiveConnections } from "../connections/live-connections.js";
import type { Traffic } from "../connections/traffic.js";
import {
  LiveOriginNotAllowedError,
  LiveTicketInvalidError,
  LiveUnavailableError,
} from "../live.errors.js";
import { LIVE_PATH } from "../live-message.js";
import { LiveRelay } from "../relay/live-relay.js";
import { connectionLimitsIn } from "../tickets/connection-limits.js";
import { LiveTickets } from "../tickets/live-tickets.js";

/** Every check of a client before its connection counts (API-LIVE-01). */
@Injectable()
export class LiveAdmission {
  private readonly logger = new Logger(LiveAdmission.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly tickets: LiveTickets,
    private readonly check: ConnectionCheck,
    private readonly register: ConnectionRegister,
    private readonly connections: LiveConnections,
    private readonly relay: LiveRelay,
    private readonly stopSignal: StopSignal,
    private readonly modules: ModuleRef,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * @throws LiveTicketInvalidError, LiveOriginNotAllowedError
   * @throws RefusedCallerError when the organization is suspended, or asks for a second step that is missing.
   * @throws LiveUnavailableError while the app stops, has too much to do, or can't reach Redis.
   */
  async admit(socket: Socket, traffic: Traffic): Promise<LiveConnection> {
    this.refuseWhenBusy();
    try {
      return await this.letIn(socket, traffic);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      this.logger.warn({ err: error }, "a live connection wasn't possible");
      throw new LiveUnavailableError({ cause: error });
    }
  }

  private refuseWhenBusy(): void {
    // Its module exports it to nobody, and the guide keeps that file.
    const watcher = this.modules.get(OverloadWatcher, { strict: false });
    if (
      this.stopSignal.signal.aborted ||
      !this.relay.isHearing ||
      watcher.refusesRequest()
    )
      throw new LiveUnavailableError();
  }

  private async letIn(
    socket: Socket,
    traffic: Traffic,
  ): Promise<LiveConnection> {
    const { auth, headers } = socket.handshake;
    const login = await this.tickets.take(auth["ticket"]);
    // Nobody needs it any more, and what isn't there can't get into a log.
    delete auth["ticket"];
    if (login === undefined) throw new LiveTicketInvalidError();
    this.checkOrigin(headers.origin);
    const connection = new LiveConnection(socket, traffic, login);
    this.connections.add(connection);
    try {
      await this.checkRights(connection);
      await this.note(connection);
      return connection;
    } catch (error) {
      this.connections.remove(connection);
      throw error;
    }
  }

  /**
   * Browsers don't protect live connections from other websites, so we do (API-LIVE-01b). An app that isn't a browser sends none, or our
   * own address, as React Native does. The operations console has no live connection.
   */
  private checkOrigin(origin: string | undefined): void {
    const allowed = [
      this.config.get("WEB_ORIGIN", { infer: true }),
      this.config.get("PUBLIC_URL", { infer: true }),
    ].map((address) => new URL(address).origin);
    if (origin === undefined || allowed.includes(origin)) return;
    securityEvent("access_denied", {
      method: "GET",
      route: LIVE_PATH,
      status: 403,
    });
    throw new LiveOriginNotAllowedError();
  }

  /** The ticket is up to a minute old. */
  private async checkRights(connection: LiveConnection): Promise<void> {
    const [verdict] = await this.check.look([connection]);
    if (verdict !== undefined) connection.apply(verdict);
    refuseEnded(connection);
  }

  /** From here on it counts, and is cleaned up when it ends. */
  private async note(connection: LiveConnection): Promise<void> {
    const isOpen = await this.register.open(
      connection,
      connectionLimitsIn(this.config),
    );
    // Too many tickets were made at once. The next request for one says what is wrong.
    if (!isOpen) throw new LiveTicketInvalidError();
    this.connections.follow(connection);
    refuseEnded(connection);
  }
}

/** Something can happen at every moment, also between the first check and the last. */
function refuseEnded({ endReason }: LiveConnection): void {
  if (endReason === undefined) return;
  if (endReason === "ORGANIZATION_SUSPENDED") throw suspended();
  if (endReason === "SECOND_STEP_REQUIRED") throw secondStepRequired();
  throw endReason === "SERVER_STOPPING"
    ? new LiveUnavailableError()
    : new LiveTicketInvalidError();
}
