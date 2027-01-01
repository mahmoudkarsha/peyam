import type { CallRoute } from "../../../shared/call-route.js";
import {
  CallNotSupportedError,
  CallsDisabledError,
  GroupCallsDisabledError,
  VideoDisabledError,
} from "./call.errors.js";

/** How long it rings. */
export const RINGS_MS = 45_000;
/** How long a direct call waits for the offer of who started it. */
export const OFFER_MS = 15_000;
/** How long the media server and the recorder may take, before somebody looks what became of a call. */
export const PREPARATION_MS = 60_000;
/** No call is longer. */
export const LONGEST_MS = 4 * 60 * 60_000;
/** How long somebody who was removed stays out. */
export const REMOVED_MS = 5 * 60_000;
/** How long somebody may take to connect to the media server after they joined. */
export const CONNECTING_MS = 2 * 60_000;
/** How often a job looks whether a call still goes on. */
export const LOOK_MS = 60_000;
/** A larger group doesn't ring. */
const RINGING_PEOPLE = 16;

/** What somebody wants to start. */
export interface WantedCall {
  readonly type: "DIRECT" | "GROUP" | "CHANNEL";
  readonly video: boolean;
}

/** What the organization allows. */
export interface Allowed {
  readonly callsEnabled: boolean;
  readonly videoEnabled: boolean;
  readonly groupCallsEnabled: boolean;
}

/**
 * Whether the organization lets somebody start any call, before anybody looks at the conversation.
 *
 * @throws CallsDisabledError
 * @throws VideoDisabledError
 */
export function refuseDisabled(allowed: Allowed, video: boolean): void {
  if (!allowed.callsEnabled) throw new CallsDisabledError();
  if (video && !allowed.videoEnabled) throw new VideoDisabledError();
}

/**
 * Whether this kind of conversation can have a call.
 *
 * @throws CallNotSupportedError
 * @throws GroupCallsDisabledError also when calls are recorded.
 */
export function refuseConversation(
  allowed: Allowed,
  type: WantedCall["type"],
): asserts type is "DIRECT" | "GROUP" {
  if (type === "CHANNEL") throw new CallNotSupportedError();
  if (type === "GROUP" && !allowed.groupCallsEnabled)
    throw new GroupCallsDisabledError();
}

/** Only the media server connects more than two people, and only there is a recorder. */
export const routeOf = (
  type: "DIRECT" | "GROUP",
  isRecorded: boolean,
): CallRoute => (type === "GROUP" || isRecorded ? "MEDIA_SERVER" : "DIRECT");

/** @param people - Everybody in the conversation, with who calls. */
export const ringsIn = (type: "DIRECT" | "GROUP", people: number): boolean =>
  type === "DIRECT" || people <= RINGING_PEOPLE;
