import { createHash, randomUUID } from "node:crypto";
import { AccessToken } from "livekit-server-sdk";
import request, { type Response } from "supertest";
import {
  type CallPlace,
  roomNameOf,
} from "@/contexts/calls/features/media-server/domain/room-name.js";
import type { TestApp } from "../app.js";
import { asOwner } from "../databases.js";
import type { Member } from "../people.js";
import { type CallWorld, LIVEKIT_KEY, LIVEKIT_SECRET } from "./call-world.js";

/** What LiveKit says, in its own form. */
export interface LiveKitEvent {
  readonly event: string;
  readonly id?: string;
  readonly room?: { readonly name: string };
  readonly participant?: object;
  readonly track?: object;
  readonly egressInfo?: object;
}

/** Calls through the media server, with a group of colleagues. */
export class MediaCalls {
  constructor(
    private readonly world: CallWorld,
    private readonly test: TestApp,
  ) {}

  /** A group: the first one is its admin. */
  async group(
    size: number,
  ): Promise<{ members: Member[]; conversationId: string }> {
    const first = await this.test.people.member("member");
    const members = [first];
    while (members.length < size)
      // oxlint-disable-next-line no-await-in-loop -- one after the other is fast enough
      members.push(await this.test.people.member("member", first));
    const conversationId = this.world.conversations.add(
      "GROUP",
      members.map(({ id }) => id),
      [first.id],
    );
    return { members, conversationId };
  }

  /** Somebody starts one. */
  async start(
    { post, organizationId }: Member,
    conversationId: string,
  ): Promise<CallPlace> {
    const { body } = (await post("/v1/calls", {
      conversationId,
      video: true,
    }).expect(201)) as { body: unknown };
    return { organizationId, callId: (body as { callId: string }).callId };
  }

  async join({ post }: Member, { callId }: CallPlace): Promise<void> {
    await post(`/v1/calls/${callId}/join`).expect(200);
  }

  /** LiveKit says something about a room, with its signature. */
  async tell(place: CallPlace, event: LiveKitEvent): Promise<Response> {
    return this.send({ room: { name: roomNameOf(place) }, ...event });
  }

  /** Somebody is connected to the room, or no longer. */
  async tellOf(
    place: CallPlace,
    event: string,
    person: { identity: string; sid: string; disconnectReason?: string },
  ): Promise<Response> {
    return this.tell(place, { event, participant: person });
  }

  async send(event: LiveKitEvent, secret = LIVEKIT_SECRET): Promise<Response> {
    const body = JSON.stringify({ id: `EV_${randomUUID()}`, ...event });
    return this.sendSigned(body, body, secret);
  }

  /** @param signed - What the signature covers. */
  async sendSigned(
    body: string,
    signed: string,
    secret = LIVEKIT_SECRET,
  ): Promise<Response> {
    const signature = await signatureOf(signed, secret);
    return request(this.test.app.getHttpServer())
      .post("/v1/media-server-events")
      .set("Content-Type", "application/webhook+json")
      .set("Authorization", signature)
      .send(body);
  }

  /** What the database says of a call. */
  async row<Row extends object>(
    { organizationId, callId }: CallPlace,
    columns: string,
  ): Promise<Row | undefined> {
    const [row] = await asOwner<Row>(
      organizationId,
      `select ${columns} from calls.calls where id = $1`,
      [callId],
    );
    return row;
  }
}

/** As LiveKit signs: a token of its key, with the hash of the body in it. */
async function signatureOf(body: string, secret: string): Promise<string> {
  const token = new AccessToken(LIVEKIT_KEY, secret);
  token.sha256 = createHash("sha256").update(body).digest("base64");
  return token.toJwt();
}
