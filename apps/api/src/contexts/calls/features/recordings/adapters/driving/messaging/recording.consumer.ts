import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { organizationOf } from "../../../../../shared/organization-of.js";
import {
  CallRecorder,
  CHECK_RECORDING,
  MARK_CALL_RECORDED,
} from "../../../application/call-recorder.service.js";
import {
  DELETE_RECORDING_FILE,
  RecordingKeeper,
} from "../../../application/recording-keeper.service.js";

/** The jobs about recordings. All of them ask others over the network, so none has a transaction open, and each can come twice. */
@Injectable()
export class RecordingConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly recorder: CallRecorder,
    private readonly keeper: RecordingKeeper,
  ) {}

  onModuleInit(): void {
    this.jobs.receiveLong(CHECK_RECORDING, async (message) =>
      this.recorder.check(
        { organizationId: organizationOf(message), callId: message.subject },
        { isCallOver: true },
      ),
    );
    this.jobs.receiveLong(DELETE_RECORDING_FILE, async (message) =>
      this.keeper.deleteFile(organizationOf(message), message.subject),
    );
    this.jobs.receiveLong(MARK_CALL_RECORDED, async (message) =>
      this.recorder.markCall({
        organizationId: organizationOf(message),
        callId: message.subject,
      }),
    );
  }
}
