import { randomUUID } from "node:crypto";
import { ConfigService } from "@nestjs/config";
import { LiveKitMediaEvents } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-media-events.js";
import { LiveKitServer } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-server.js";
import { MediaEvents } from "@/contexts/calls/features/media-server/application/ports/media-events.js";
import { MediaRooms } from "@/contexts/calls/features/media-server/application/ports/media-rooms.js";
import { Recorder } from "@/contexts/calls/features/media-server/application/ports/recorder.js";
import { CallClientMessages } from "@/contexts/calls/shared/client-messages.js";
import { CallClients } from "@/contexts/calls/features/neighbours/application/ports/call-clients.js";
import { CallConversations } from "@/contexts/calls/features/neighbours/application/ports/call-conversations.js";
import { CallMessages } from "@/contexts/calls/features/neighbours/application/ports/call-messages.js";
import { CallPeople } from "@/contexts/calls/features/neighbours/application/ports/call-people.js";
import { CallPolicies } from "@/contexts/calls/features/neighbours/application/ports/call-policies.js";
import { RecordingSpace } from "@/contexts/calls/features/recordings/application/ports/recording-space.js";
import { permissionsOfMember } from "@peyam/authorization";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { type Fake, startApp, type TestApp } from "../app.js";
import type { Member } from "../people.js";
import {
  FakeRecorder,
  FakeRooms,
  FakeSpace,
  FakeStorage,
} from "./fake-media-server.js";
import {
  FakeClientMessages,
  FakeClients,
  FakeConversations,
  FakeMessages,
  FakePeople,
  FakePolicies,
} from "./fake-neighbours.js";

/** The settings of a LiveKit that isn't there: what it signs is checked all the same. */
export const LIVEKIT_KEY = "test-only-key";
export const LIVEKIT_SECRET = "test-only-secret-with-enough-characters";

const liveKitSettings: Readonly<Record<string, unknown>> = {
  LIVEKIT_PUBLIC_URL: "https://media.test",
  LIVEKIT_URL: "http://livekit.test:7880",
  LIVEKIT_API_KEY: LIVEKIT_KEY,
  LIVEKIT_API_SECRET: LIVEKIT_SECRET,
  RECORDING_ENABLED: true,
};

/** LiveKit's part of the app, with settings of a test. */
export const liveKitServer = (
  settings: Readonly<Record<string, unknown>> = {},
): LiveKitServer =>
  new LiveKitServer(new ConfigService({ ...liveKitSettings, ...settings }));

/** One device of somebody, with a live connection. */
export class Phone {
  readonly connectionId = randomUUID();

  constructor(
    readonly owner: Member,
    private readonly messages: FakeClientMessages,
  ) {}

  /** What it is answered. A refusal is thrown. */
  async send(type: string, body: object): Promise<object | undefined> {
    const { id, organizationId } = this.owner;
    return this.messages.send(type, body, {
      caller: {
        id,
        organizationId,
        permissions: permissionsOfMember("member"),
        emailVerified: true,
      },
      connectionId: this.connectionId,
    });
  }

  async lose(): Promise<void> {
    await this.messages.lose(this.owner.organizationId, this.connectionId);
  }
}

/** Everything around the calls of a test. What belongs to other branches is a stand-in, and so is the media server. */
export class CallWorld {
  readonly conversations = new FakeConversations();
  readonly messages = new FakeMessages();
  readonly policies = new FakePolicies();
  readonly clients = new FakeClients(this.conversations);
  readonly incoming = new FakeClientMessages();
  readonly rooms = new FakeRooms();
  readonly recorder = new FakeRecorder();
  readonly space = new FakeSpace();
  readonly storage = new FakeStorage();

  /** The app with all of it. Two of them share it, as two copies share the database. */
  async start(options: { readonly receives?: boolean } = {}): Promise<TestApp> {
    return startApp({ ...options, fakes: this.fakes() });
  }

  phoneOf(owner: Member): Phone {
    return new Phone(owner, this.incoming);
  }

  private fakes(): Fake[] {
    return [
      { of: CallConversations, value: this.conversations },
      { of: CallMessages, value: this.messages },
      { of: CallPeople, value: new FakePeople() },
      { of: CallPolicies, value: this.policies },
      { of: CallClients, value: this.clients },
      { of: CallClientMessages, value: this.incoming },
      { of: MediaRooms, value: this.rooms },
      { of: Recorder, value: this.recorder },
      { of: MediaEvents, value: new LiveKitMediaEvents(liveKitServer()) },
      { of: RecordingSpace, value: this.space },
      { of: FileStorage, value: this.storage },
    ];
  }
}
