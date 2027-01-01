import { Injectable } from "@nestjs/common";
import {
  EgressClient,
  EncodedFileOutput,
  EncodedFileType,
  ServerError,
} from "livekit-server-sdk";
import {
  Recorder,
  type RecorderReport,
  type RecordingOrder,
} from "../../../application/ports/recorder.js";
import { MediaServerUnavailableError } from "../../../domain/media-server.errors.js";
import { roomNameOf } from "../../../domain/room-name.js";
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

  constructor({ account, records }: LiveKitServer) {
    super();
    if (account !== undefined && records)
      this.egress = new EgressClient(account.url, account.key, account.secret, {
        ...PATIENCE,
        requestTimeout: START_SECONDS,
      });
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

  async ask(reference: string): Promise<RecorderReport | undefined> {
    const [info] = await this.call(async (egress) =>
      egress.listEgress({ egressId: reference }),
    );
    return info === undefined ? undefined : reportOf(info);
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
