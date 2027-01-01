import { Injectable } from "@nestjs/common";
import { type IceServer, Relay } from "./ports/relay.js";

/** `RelayCredentials` in the contract. */
export interface RelayCredentials {
  readonly iceServers: readonly IceServer[];
  readonly expiresAt: string;
}

/**
 * Both apps ask when a call begins, and use the login in the same moment. The relay looks at the time only then: a call that goes on keeps its
 * place for as long as it lasts (coturn, "TURN REST API": the password "is never expiring" within a session).
 */
const LIFETIME_MS = 2 * 60_000;

/** Lets one person begin to use the relay within two minutes. */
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
