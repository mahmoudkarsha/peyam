import type { CallRoute } from "../../../../shared/call-route.js";

/** Which call it is, and who started it. */
export interface AlertedCall {
  readonly callId: string;
  readonly conversationId: string;
  readonly callerUserId: string;
}

/** What a phone needs to ring. */
export interface RingingCall extends AlertedCall {
  readonly route: CallRoute;
  readonly video: boolean;
  readonly recorded: boolean;
}

/** Reaches people whose app is closed. Each is called in the transaction of the call, and sent after it. */
export abstract class CallAlerts {
  /** Their phones ring for 45 seconds. */
  abstract ring(
    organizationId: string,
    call: RingingCall,
    userIds: readonly string[],
  ): Promise<void>;

  /** It doesn't ring for them any more, whatever the reason. */
  abstract stopRinging(
    organizationId: string,
    callId: string,
    userIds: readonly string[],
  ): Promise<void>;

  /** A call began in a group that is too large to ring. Everybody in it is told, but who started it. */
  abstract tellStarted(
    organizationId: string,
    call: AlertedCall,
  ): Promise<void>;
}
