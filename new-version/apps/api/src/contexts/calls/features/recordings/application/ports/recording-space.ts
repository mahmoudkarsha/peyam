import type { Space } from "../../domain/recording-space.js";

/** Measures the disk on which recordings land. */
export abstract class RecordingSpace {
  abstract measure(): Promise<Space>;
}
