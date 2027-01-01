import { Injectable } from "@nestjs/common";
import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/**
 * What still works when the plan of an organization has ended, besides everything that only reads. Each is an operation of the contract,
 * with `{}` for what varies in its address. Everything else that changes something is refused, so a new endpoint is refused until somebody
 * adds it here and says why.
 */
const STILL_WORKS: ReadonlySet<string> = new Set([
  // One's own account, which belongs to the person and not to the organization.
  "PATCH /v1/me",
  "PATCH /v1/me/member-profile",
  "POST /v1/me/sessions/revoke-others",
  "DELETE /v1/me/sessions/{}",
  // Leaving, deleting, and keeping others out.
  "POST /v1/organizations/{}/leave",
  "DELETE /v1/organizations/{}",
  "DELETE /v1/members/{}",
  "DELETE /v1/members/{}/sessions",
  "DELETE /v1/member-sessions",
  "POST /v1/organization-invitations/{}/revoke",
  "DELETE /v1/conversations/{}",
  "DELETE /v1/conversations/{}/members/{}",
  "DELETE /v1/messages/{}",
  "DELETE /v1/files/{}",
  "DELETE /v1/recordings/{}",
  "DELETE /v1/me/contacts/{}",
  // These look first at the organization that was asked for. It isn't always the one that somebody works in.
  "POST /v1/organization-invitations/inspect",
  "POST /v1/organization-invitations/accept",
  "POST /v1/organization-invitations/sign-up",
  // Switching recording off, and nothing else: the settings look at that themselves.
  "PATCH /v1/organization-settings",
  // Reading: how far somebody has read, what wakes their devices, and the links to what is there.
  "POST /v1/recording-notice/confirm",
  "PUT /v1/conversations/{}/receipt",
  "POST /v1/push-subscriptions",
  "DELETE /v1/push-subscriptions/{}",
  "POST /v1/push-devices",
  "DELETE /v1/push-devices/{}",
  "POST /v1/live-tickets",
  "POST /v1/recordings/{}/links",
  // A call that is going on isn't cut off. No new one starts.
  "POST /v1/calls/{}/join",
  "POST /v1/calls/{}/reject",
  "POST /v1/calls/{}/mute",
  "DELETE /v1/calls/{}/participants/{}",
  "POST /v1/calls/{}/end",
]);

/** The same for the messages of a live connection. */
const LIVE_STILL_WORKS: ReadonlySet<string> = new Set([
  "RECEIPT_SEND",
  "TYPING_SEND",
  "POKE_SEND",
  "CALL_OFFER",
  "CALL_ANSWER",
  "ICE_CANDIDATE_SEND",
  "CALL_REJECT",
  "CALL_HANG_UP",
  "SCREEN_SHARING_SEND",
]);

const READS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

/** The time that the customer paid for is over, and the days after it too. */
export class SubscriptionEndedError extends DomainError {
  constructor() {
    super(
      ErrorCode.SUBSCRIPTION_ENDED,
      "The plan has ended. Everything can still be read, and nothing was deleted.",
    );
  }
}

/** Whether the plan of an organization has ended. */
export type IsReadOnly = (organizationId: string) => Promise<boolean>;

/**
 * The one check for organizations whose plan has ended: for every request and for every live message. The area `organizations` knows the
 * plans, and this folder can't ask it, so it says at the start how they are asked.
 */
@Injectable()
export class ReadOnlyCheck {
  private isReadOnly: IsReadOnly | undefined;

  /** Called once, in `onModuleInit` of the feature that keeps the plans. */
  askWith(isReadOnly: IsReadOnly): void {
    this.isReadOnly = isReadOnly;
  }

  /**
   * @param path - As the router has it: `/v1/members/:userId`.
   * @throws SubscriptionEndedError
   */
  async refuseRequest(
    organizationId: string,
    method: string,
    path: string,
  ): Promise<void> {
    const operation = `${method} ${path.replaceAll(/:\w+/g, "{}")}`;
    if (READS.has(method) || STILL_WORKS.has(operation)) return;
    await this.refuse(organizationId);
  }

  /** @throws SubscriptionEndedError */
  async refuseMessage(organizationId: string, type: string): Promise<void> {
    if (!LIVE_STILL_WORKS.has(type)) await this.refuse(organizationId);
  }

  private async refuse(organizationId: string): Promise<void> {
    if (this.isReadOnly === undefined)
      throw new Error("Nobody knows the plans of organizations");
    if (await this.isReadOnly(organizationId))
      throw new SubscriptionEndedError();
  }
}
