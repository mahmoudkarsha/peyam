import { statfs } from "node:fs/promises";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { RecordingSpace } from "../../../application/ports/recording-space.js";
import type { Space } from "../../../domain/recording-space.js";

/** What `df` counts: blocks that only root may use are neither used nor free. */
interface Blocks {
  readonly blocks: number;
  readonly bfree: number;
  readonly bavail: number;
}

/** As `df` says it, and as the backup container measures it (`infra`, PROD-DISK-02). */
export function usedPercentOf({ blocks, bfree, bavail }: Blocks): number {
  const used = blocks - bfree;
  return Math.ceil((used * 100) / Math.max(1, used + bavail));
}

/**
 * Asks the disk under our own container. Docker keeps the containers and the named volumes of a server on one disk, so it is the one on
 * which the storage writes. That is no longer true when the storage is on another server, or its volume on a disk of its own.
 */
@Injectable()
export class DiskRecordingSpace extends RecordingSpace {
  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  async measure(): Promise<Space> {
    return {
      usedPercent: usedPercentOf(await statfs("/")),
      urgentPercent: this.config.get("DISK_URGENT_PERCENT", { infer: true }),
    };
  }
}
