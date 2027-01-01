import { randomUUID } from "node:crypto";
import { ConfigService } from "@nestjs/config";
import { LiveKitMediaEvents } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-media-events.js";
import { LiveKitServer } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-server.js";
import { MediaEvents } from "@/contexts/calls/features/media-server/application/ports/media-events.js";
import { MediaRooms } from "@/contexts/calls/features/media-server/application/ports/media-rooms.js";
import { Recorder } from "@/contexts/calls/features/media-server/application/ports/recorder.js";
import { CallLeavers } from "@/contexts/calls/features/calls/application/call-leavers.service.js";
import { CallClients } from "@/contexts/calls/features/neighbours/application/ports/call-clients.js";
import { CallConversations } from "@/contexts/calls/features/neighbours/application/ports/call-conversations.js";
import { CallMessages } from "@/contexts/calls/features/neighbours/application/ports/call-messages.js";
import { CallPeople } from "@/contexts/calls/features/neighbours/application/ports/call-people.js";
import { CallPolicies } from "@/contexts/calls/features/neighbours/application/ports/call-policies.js";
import { RecordingSpace } from "@/contexts/calls/features/recordings/application/ports/recording-space.js";
import { permissionsOfMember } from "@newstarters/talk-authorization";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { LiveMessages } from "@/shared/live/messages/live-messages.js";
import { type Fake, startApp, type TestApp } from "../app.js";
import type { Member } from "../people.js";
import {
  FakeRecorder,
  FakeRooms,
  FakeSpace,
  FakeStorage,
} from "./fake-media-server.js";
import {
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

/** One device of somebody. What it sends goes the way of the live connection, without a socket. */
export class Phone {
  readonly connectionId = randomUUID();

  constructor(
    readonly owner: Member,
    private readonly app: TestApp["app"],
  ) {}

  /** What it is answered. A refusal is thrown. */
  async send(type: string, body: object): Promise<object> {
    const { id, organizationId } = this.owner;
    const answer = await this.app.get(LiveMessages).answer(type, body, {
      caller: {
        id,
        organizationId,
        permissions: permissionsOfMember("member"),
        emailVerified: true,
      },
      connectionId: this.connectionId,
    });
    if (!answer.ok) throw Object.assign(new Error(type), answer.problem);
    return answer;
  }

  async lose(): Promise<void> {
    await this.app
      .get(CallLeavers)
      .connectionLost(this.owner.organizationId, this.connectionId);
  }
}

/** Everything around the calls of a test. What belongs to other areas is a stand-in, so that a test can look at it, and so is the media server. `call-sockets.ts` has the real ones. */
export class CallWorld {
  readonly conversations = new FakeConversations();
  readonly messages = new FakeMessages();
  readonly policies = new FakePolicies();
  readonly clients = new FakeClients(this.conversations);
  readonly rooms = new FakeRooms();
  readonly recorder = new FakeRecorder();
  readonly space = new FakeSpace();
  readonly storage = new FakeStorage();
  private app: TestApp["app"] | undefined;

  /** The app with all of it. Two of them share it, as two copies share the database. */
  async start(options: { readonly receives?: boolean } = {}): Promise<TestApp> {
    const test = await startApp({ ...options, fakes: this.fakes() });
    this.app = test.app;
    return test;
  }

  phoneOf(owner: Member): Phone {
    if (this.app === undefined) throw new Error("The app isn't started");
    return new Phone(owner, this.app);
  }

  private fakes(): Fake[] {
    return [
      { of: CallConversations, value: this.conversations },
      { of: CallMessages, value: this.messages },
      { of: CallPeople, value: new FakePeople() },
      { of: CallPolicies, value: this.policies },
      { of: CallClients, value: this.clients },
      ...this.servers(),
    ];
  }

  /** Only what runs next to the app: the media server and the storage. */
  servers(): Fake[] {
    return [
      { of: MediaRooms, value: this.rooms },
      { of: Recorder, value: this.recorder },
      { of: MediaEvents, value: new LiveKitMediaEvents(liveKitServer()) },
      { of: RecordingSpace, value: this.space },
      { of: FileStorage, value: this.storage },
    ];
  }
}
