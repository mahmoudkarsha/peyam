import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type RecordingNumbers,
  RecordingRepository,
} from "./ports/recording.repository.js";

/**
 * All that anybody outside of this area learns about recordings: two numbers for an organization, for its storage and its plan. Nothing
 * here may ever name or open one (ADR 0006).
 */
@Injectable()
export class RecordingUsage {
  constructor(
    private readonly recordings: RecordingRepository,
    private readonly uow: UnitOfWork,
  ) {}

  /** What an organization has now. Deleted ones and those that are still being made don't count. */
  async of(organizationId: string): Promise<RecordingNumbers> {
    return this.uow.runFor(organizationId, async () =>
      this.recordings.numbers(),
    );
  }
}
