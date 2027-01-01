import { type EgressInfo, EgressStatus } from "livekit-server-sdk";
import type { RecorderReport } from "../../../application/ports/recorder.js";

const NANOSECONDS = 1_000_000_000;

/** What LiveKit's recorder says of a recording, without the name of its file. One that reached a limit is whole until there. */
export function reportOf({ status, fileResults }: EgressInfo): RecorderReport {
  switch (status) {
    case EgressStatus.EGRESS_STARTING:
      return { state: "STARTING" };
    case EgressStatus.EGRESS_ACTIVE:
    case EgressStatus.EGRESS_ENDING:
      return { state: "RUNNING" };
    case EgressStatus.EGRESS_COMPLETE:
    case EgressStatus.EGRESS_LIMIT_REACHED:
      return done(fileResults);
    case EgressStatus.EGRESS_FAILED:
    case EgressStatus.EGRESS_ABORTED:
      return { state: "FAILED" };
  }
}

/** An empty file is no recording. */
function done([file]: EgressInfo["fileResults"]): RecorderReport {
  const sizeBytes = Number(file?.size ?? 0);
  return sizeBytes > 0
    ? {
        state: "DONE",
        sizeBytes,
        durationSeconds: Math.round(Number(file?.duration ?? 0) / NANOSECONDS),
      }
    : { state: "FAILED" };
}
