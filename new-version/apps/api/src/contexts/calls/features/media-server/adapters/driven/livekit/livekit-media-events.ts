import { Injectable } from "@nestjs/common";
import {
  type ParticipantInfo,
  TrackSource,
  type WebhookEvent,
  WebhookReceiver,
} from "livekit-server-sdk";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import {
  type MediaEvent,
  MediaEvents,
  type ReceivedEvent,
} from "../../../application/ports/media-events.js";
import {
  MediaServerSignatureInvalidError,
  MediaServerUnavailableError,
} from "../../../domain/media-server.errors.js";
import { isPerson } from "./livekit-media-rooms.js";
import { LiveKitServer } from "./livekit-server.js";
import { reportOf } from "./recorder-report.js";

/** Two of `DisconnectReason`, which the library doesn't export. */
const CLIENT_INITIATED = 1;
/** They connected from another device. That one counts now. */
const DUPLICATE_IDENTITY = 2;

/** Checks and reads the webhooks of LiveKit. It signs them with the same key that we sign our tokens with. */
@Injectable()
export class LiveKitMediaEvents extends MediaEvents {
  private readonly receiver: WebhookReceiver | undefined;

  constructor({ account }: LiveKitServer) {
    super();
    if (account !== undefined)
      this.receiver = new WebhookReceiver(account.key, account.secret);
  }

  async read(
    body: Buffer,
    authorization: string | undefined,
  ): Promise<ReceivedEvent> {
    if (this.receiver === undefined) throw new MediaServerUnavailableError();
    const received = await receive(
      this.receiver,
      body.toString("utf8"),
      authorization,
    );
    const { id, room, egressInfo } = received;
    if (id === "")
      throw new ValidationFailedError([{ field: "id", code: "REQUIRED" }]);
    return {
      key: id,
      room: room?.name ?? egressInfo?.roomName ?? "",
      event: translate(received),
    };
  }
}

async function receive(
  receiver: WebhookReceiver,
  body: string,
  authorization: string | undefined,
): Promise<WebhookEvent> {
  try {
    return await receiver.receive(body, authorization);
  } catch (error) {
    // The signature was right, and what it covers is no event.
    if (error instanceof SyntaxError || isFromReading(error))
      throw new ValidationFailedError([]);
    throw new MediaServerSignatureInvalidError();
  }
}

const isFromReading = (error: unknown): boolean =>
  error instanceof Error && error.message.startsWith("cannot decode message");

function translate(received: WebhookEvent): MediaEvent | undefined {
  const { event, participant, egressInfo } = received;
  if (event === "room_finished") return { kind: "ROOM_CLOSED" };
  if (egressInfo !== undefined)
    return {
      kind: "RECORDER",
      reference: egressInfo.egressId,
      report: reportOf(egressInfo),
    };
  return participant !== undefined && isPerson(participant)
    ? ofPerson(received, participant)
    : undefined;
}

function ofPerson(
  { event, track }: WebhookEvent,
  { identity: userId, sid: connection, disconnectReason }: ParticipantInfo,
): MediaEvent | undefined {
  switch (event) {
    case "participant_joined":
      return { kind: "CONNECTED", userId, connection };
    case "participant_left":
    case "participant_connection_aborted":
      return (disconnectReason as number) === DUPLICATE_IDENTITY
        ? undefined
        : {
            kind: "DISCONNECTED",
            userId,
            connection,
            onPurpose: (disconnectReason as number) === CLIENT_INITIATED,
          };
    case "track_published":
    case "track_unpublished":
      return track?.source === TrackSource.SCREEN_SHARE
        ? {
            kind:
              event === "track_published" ? "SCREEN_STARTED" : "SCREEN_STOPPED",
            userId,
            track: track.sid,
          }
        : undefined;
    default:
      return undefined;
  }
}
