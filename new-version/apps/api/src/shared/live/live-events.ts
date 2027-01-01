import type { EndReason } from "./live-message.js";

/**
 * The events of the areas after which live connections are checked at once. This folder can't ask an area, so it hears them by their name,
 * and says here what it reads of each.
 */
export const LIVE_EVENTS = {
  accountBlocked: "AccountBlocked",
  /** People were signed out by an admin, or because the organization allows one device. */
  sessionsEnded: "SessionsEnded",
  memberLeft: "MemberLeft",
  /** Somebody may do more or less from now on. */
  memberRoleChanged: "MemberRoleChanged",
  /** Also when its owner deleted it. */
  organizationSuspended: "OrganizationSuspended",
  organizationDeleted: "OrganizationDeleted",
  /** A second step at the login can be required from now on. */
  organizationSettingsChanged: "OrganizationSettingsChanged",
} as const;

/** What is read of an event about one person. */
export interface PersonEvent {
  readonly userId: string;
}

/** What is read of an event about a member. */
export interface MemberEvent extends PersonEvent {
  readonly organizationId: string;
}

/** What is read of an event about an organization. */
export interface OrganizationEvent {
  readonly organizationId: string;
}

/** What is read of `SessionsEnded`. A login that goes on is found in the database, so nobody has to name it. */
export interface SessionsEndedEvent {
  readonly userIds: readonly string[];
  readonly reason: Extract<
    EndReason,
    "SIGNED_OUT_BY_ADMIN" | "SIGNED_IN_ELSEWHERE"
  >;
}
