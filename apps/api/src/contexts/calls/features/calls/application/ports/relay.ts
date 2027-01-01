/** One server for `RTCPeerConnection`. */
export interface IceServer {
  readonly urls: readonly string[];
  readonly username: string;
  readonly credential: string;
}

/** The relay, for where a network blocks the direct way. */
export abstract class Relay {
  /** Undefined when this server has none. */
  abstract loginFor(userId: string, expiresAt: Date): IceServer | undefined;
}
