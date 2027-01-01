import { Injectable } from "@nestjs/common";
import {
  EgressClient,
  EgressStatus,
  EncodedFileOutput,
  EncodedFileType,
  RoomServiceClient,
  ServerError,
} from "livekit-server-sdk";
import {
  Recorder,
  type RecorderReport,
  type RecordingOrder,
} from "../../../application/ports/recorder.js";
import { MediaServerUnavailableError } from "../../../domain/media-server.errors.js";
import { type CallPlace, roomNameOf } from "../../../domain/room-name.js";
import { isPerson } from "./livekit-media-rooms.js";
import {
  isMissing,
  LiveKitServer,
  PATIENCE,
  unavailable,
} from "./livekit-server.js";
import { reportOf } from "./recorder-report.js";

/** Egress answers only when one of its copies has taken the job. */
const START_SECONDS = 15;

/** Everybody in one picture, with who speaks large, as one MP4 (ADR 0009). */
@Injectable()
export class LiveKitRecorder extends Recorder {
  private readonly egress: EgressClient | undefined;
  private readonly rooms: RoomServiceClient | undefined;

  constructor({ account, records }: LiveKitServer) {
    super();
    if (account === undefined || !records) return;
    const { url, key, secret } = account;
    this.egress = new EgressClient(url, key, secret, {
      ...PATIENCE,
      requestTimeout: START_SECONDS,
    });
    this.rooms = new RoomServiceClient(url, key, secret, PATIENCE);
  }

  get isThere(): boolean {
    return this.egress !== undefined;
  }

  async start({ place, storageKey }: RecordingOrder): Promise<string> {
    const output = new EncodedFileOutput({
      fileType: EncodedFileType.MP4,
      filepath: storageKey,
      // It would be a second file, with the names of the room and of the recording.
      disableManifest: true,
    });
    const { egressId } = await this.call(async (egress) =>
      egress.startRoomCompositeEgress(roomNameOf(place), output, {
        layout: "speaker",
      }),
    );
    return egressId;
  }

  async stop(reference: string): Promise<void> {
    await this.call(async (egress) => {
      try {
        await egress.stopEgress(reference);
      } catch (error) {
        if (!hasStopped(error)) throw error;
      }
    });
  }

  /**
   * LiveKit says of a recorder that was killed that it records, for ever. So look into the room too, and there first: one that ends as it
   * should says so before it leaves.
   */
  async ask(
    reference: string,
    going?: CallPlace,
  ): Promise<RecorderReport | undefined> {
    const hasLeft =
      going !== undefined && (await this.hasLeft(reference, going));
    const [info] = await this.call(async (egress) =>
      egress.listEgress({ egressId: reference }),
    );
    if (info === undefined) return undefined;
    return hasLeft && info.status === EgressStatus.EGRESS_ACTIVE
      ? { state: "FAILED" }
      : reportOf(info);
  }

  /** People are in the room, and it isn't. An empty room says nothing: it is about to close. */
  private async hasLeft(reference: string, of: CallPlace): Promise<boolean> {
    const present = await this.call(
      async () => (await this.rooms?.listParticipants(roomNameOf(of))) ?? [],
    );
    return (
      present.some(isPerson) &&
      !present.some(({ identity }) => identity === reference)
    );
  }

  private async call<Answer>(
    question: (egress: EgressClient) => Promise<Answer>,
  ): Promise<Answer> {
    if (this.egress === undefined) throw new MediaServerUnavailableError();
    try {
      return await question(this.egress);
    } catch (error) {
      throw unavailable(error);
    }
  }
}

/** It is gone, or over already. */
const hasStopped = (error: unknown): boolean =>
  isMissing(error) ||
  (error instanceof ServerError && error.code === "failed_precondition");
