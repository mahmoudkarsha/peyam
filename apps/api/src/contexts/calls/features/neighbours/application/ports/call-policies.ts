/** What the owners of an organization decided about calls, within what the server can do. */
export interface CallPolicy {
  readonly callsEnabled: boolean;
  readonly videoEnabled: boolean;
  readonly groupCallsEnabled: boolean;
  readonly screenSharingEnabled: boolean;
  readonly maxCallParticipants: number;
  /** Whether every call is recorded. A plan without recording will say no here too, and nowhere else. */
  readonly recordingEnabled: boolean;
  readonly recordingChangedAt?: Date | undefined;
  /** `null`: recordings are kept for ever. */
  readonly recordingRetentionDays: number | null;
}

/** Asks the area `organizations`. A change counts at once. */
export abstract class CallPolicies {
  abstract of(organizationId: string): Promise<CallPolicy>;
}
