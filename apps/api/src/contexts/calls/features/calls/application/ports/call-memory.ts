/** What `RTCIceCandidate.toJSON()` gives: a way to reach one side. */
export interface IceCandidate {
  readonly candidate: string;
  readonly sdpMid?: string | undefined;
  readonly sdpMLineIndex?: number | undefined;
}

/**
 * What only counts for a moment, and mustn't be in the database or its backups: the signals of a direct call have the addresses of people in
 * them. All copies of the app see it.
 */
export abstract class CallMemory {
  /** For as long as it can ring. */
  abstract keepOffer(callId: string, offer: string): Promise<void>;
  abstract offerOf(callId: string): Promise<string | undefined>;
  /** Of who started it, until somebody answers. Too many are left out. */
  abstract keepCandidate(
    callId: string,
    candidate: IceCandidate,
  ): Promise<void>;
  /** Everybody who asks gets others: each candidate is given once. */
  abstract takeCandidates(callId: string): Promise<IceCandidate[]>;
  abstract forget(callId: string): Promise<void>;
  /** Whether it may be told now who is in the call: once a second. */
  abstract mayTellPeople(callId: string): Promise<boolean>;
  /** Whether nobody has planned yet to tell it in a second. */
  abstract mayPlanTelling(callId: string): Promise<boolean>;
  abstract rememberOwner(callId: string, organizationId: string): Promise<void>;
  /** Undefined when nobody knows it (any more). */
  abstract ownerOf(callId: string): Promise<string | undefined>;
}
