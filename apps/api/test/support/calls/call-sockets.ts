import { ServerSettings } from "@/contexts/organizations/features/organization-settings/application/ports/server-settings.js";
import type { ServerAbilities } from "@/contexts/organizations/features/organization-settings/domain/organization-settings.js";
import type { TestApp } from "../app.js";
import { connect, type LiveClient } from "../live/live-client.js";
import { type LiveApp, startLiveApp } from "../live/live-app.js";
import type { Member } from "../people.js";
import { CallWorld } from "./call-world.js";
import { MediaCalls } from "./media-calls.js";

/** A server on which everything is switched on. */
export class EverythingOn extends ServerSettings {
  abilities(): ServerAbilities {
    return {
      groupCallsAvailable: true,
      recordingAvailable: true,
      maxUploadSizeBytes: 1024,
    };
  }
}

/** Calls over real sockets, between real people in real conversations. Only the media server and the storage are stand-ins. */
export class CallSockets {
  private readonly clients: LiveClient[] = [];

  private constructor(
    readonly test: LiveApp,
    readonly world: CallWorld,
    readonly calls: MediaCalls,
  ) {}

  static async start(): Promise<CallSockets> {
    const world = new CallWorld();
    const test = await startLiveApp(undefined, [
      ...world.servers(),
      { of: ServerSettings, value: new EverythingOn() },
    ]);
    return new CallSockets(test, world, new MediaCalls(world, test));
  }

  get app(): TestApp["app"] {
    return this.test.app;
  }

  /** Somebody opens the app. */
  async device(who: Member): Promise<LiveClient> {
    const client = await connect(this.test.address, who);
    this.clients.push(client);
    return client;
  }

  async devices(...people: readonly Member[]): Promise<LiveClient[]> {
    return Promise.all(people.map(async (who) => this.device(who)));
  }

  leaveAll(): void {
    for (const client of this.clients.splice(0)) client.leave();
  }
}

/** Everything about calls that a device heard, in its order. */
export const callsOf = ({ got }: LiveClient): string[] =>
  got
    .map(({ type }) => type)
    .filter((type) => /^(?:CALL|ICE|SCREEN)_/.test(type));
