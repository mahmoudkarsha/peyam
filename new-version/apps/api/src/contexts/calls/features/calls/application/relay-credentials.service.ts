import { Injectable } from "@nestjs/common";
import { type IceServer, Relay } from "./ports/relay.js";

/** `RelayCredentials` in the contract. */
export interface RelayCredentials {
  readonly iceServers: readonly IceServer[];
  readonly expiresAt: string;
}

const LIFETIME_MS = 60 * 60_000;

/** Lets one person use the relay for an hour. */
@Injectable()
export class RelayCredentialsService {
  constructor(private readonly relay: Relay) {}

  /** An empty list when the server has no relay: then a call goes the direct way, or not at all. */
  make(userId: string): RelayCredentials {
    const expiresAt = new Date(Date.now() + LIFETIME_MS);
    const server = this.relay.loginFor(userId, expiresAt);
    return {
      iceServers: server === undefined ? [] : [server],
      expiresAt: expiresAt.toISOString(),
    };
  }
}
