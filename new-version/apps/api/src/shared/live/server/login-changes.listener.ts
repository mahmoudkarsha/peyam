import { Injectable, type OnModuleInit } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { LoginChanges } from "@/shared/authentication/login-changes.js";
import { ConnectionRegister } from "../connections/connection-register.js";
import {
  LIVE_EVENTS,
  type MemberEvent,
  type OrganizationEvent,
  type PersonEvent,
  type SessionsEndedEvent,
} from "../live-events.js";
import { LiveRelay } from "../relay/live-relay.js";

/** An error goes back to who carries the event, and it comes again. */
const RELIABLY = { suppressErrors: false } as const;

/**
 * Has connections checked at once when something changed about a login, a member or an organization. It never decides itself who has to
 * go: every copy of the app asks the database, so an event that comes late or twice does no harm.
 */
@Injectable()
export class LoginChangesListener implements OnModuleInit {
  constructor(
    private readonly relay: LiveRelay,
    private readonly register: ConnectionRegister,
    private readonly changes: LoginChanges,
  ) {}

  onModuleInit(): void {
    this.changes.whenChanged(async ({ userId, renewedSessionId }) =>
      this.relay.order({
        kind: "CHECK_PEOPLE",
        userIds: [userId],
        ...(renewedSessionId === undefined ? {} : { renewedSessionId }),
      }),
    );
  }

  @OnEvent(LIVE_EVENTS.accountBlocked, RELIABLY)
  @OnEvent(LIVE_EVENTS.memberRoleChanged, RELIABLY)
  async personChanged({ userId }: PersonEvent): Promise<void> {
    await this.relay.order({ kind: "CHECK_PEOPLE", userIds: [userId] });
  }

  @OnEvent(LIVE_EVENTS.sessionsEnded, RELIABLY)
  async sessionsEnded({ userIds, reason }: SessionsEndedEvent): Promise<void> {
    await this.relay.order({ kind: "CHECK_PEOPLE", userIds, reason });
  }

  @OnEvent(LIVE_EVENTS.memberLeft, RELIABLY)
  async memberLeft({ organizationId, userId }: MemberEvent): Promise<void> {
    await this.register.forget({ organizationId, userId });
    await this.relay.order({ kind: "CHECK_PEOPLE", userIds: [userId] });
  }

  @OnEvent(LIVE_EVENTS.organizationSuspended, RELIABLY)
  @OnEvent(LIVE_EVENTS.organizationDeleted, RELIABLY)
  @OnEvent(LIVE_EVENTS.organizationSettingsChanged, RELIABLY)
  async organizationChanged(event: OrganizationEvent): Promise<void> {
    const { organizationId } = event;
    await this.relay.order({ kind: "CHECK_ORGANIZATION", organizationId });
  }
}
