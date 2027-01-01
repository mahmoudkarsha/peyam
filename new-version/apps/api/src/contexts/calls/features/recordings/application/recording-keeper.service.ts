import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EachOrganization } from "@/shared/jobs/each-organization.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { CallPolicies } from "../../neighbours/index.js";
import { RecordingFiles } from "./ports/recording-files.js";
import { RecordingRepository } from "./ports/recording.repository.js";

/** The job that takes the file of a deleted recording out of the storage. */
export const DELETE_RECORDING_FILE = "delete-recording-file";

const DAY_MS = 24 * 60 * 60_000;
/** How many are hidden in one transaction. */
const AT_ONCE = 100;

/** Deletes recordings: what nobody finds any more, and what is older than the organization wants. */
@Injectable()
export class RecordingKeeper {
  private readonly logger = new Logger(RecordingKeeper.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly recordings: RecordingRepository,
    private readonly files: RecordingFiles,
    private readonly policies: CallPolicies,
    private readonly organizations: EachOrganization,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /** From now on nobody finds it, and a job deletes the file. Inside a transaction. */
  async delete(id: string): Promise<void> {
    await this.recordings.hide(id);
    await this.outbox.add({
      kind: "job",
      name: DELETE_RECORDING_FILE,
      subject: id,
      data: {},
    });
  }

  /** The file first: as long as the row is there, somebody knows that the file may be too. */
  async deleteFile(organizationId: string, id: string): Promise<void> {
    const key = await this.uow.runFor(organizationId, async () =>
      this.recordings.keyOfHidden(id),
    );
    if (key === undefined) return;
    await this.files.delete(key);
    await this.uow.runFor(organizationId, async () =>
      this.recordings.remove(id),
    );
  }

  /** Every day, for every organization. */
  async deleteOld(): Promise<void> {
    await this.organizations.run(async (organizationId) => {
      const { recordingRetentionDays: days } =
        await this.policies.of(organizationId);
      if (days === null) return;
      const before = new Date(Date.now() - days * DAY_MS);
      const deleted = await this.deleteEndedBefore(organizationId, before);
      // A number, and never which ones.
      if (deleted > 0) this.logger.log({ deleted }, "old recordings deleted");
    });
  }

  /**
   * Some of what a removed organization still has, with the files. One that the recorder still writes has to wait: its file would come after
   * we deleted it.
   */
  async purge(
    organizationId: string,
  ): Promise<{ removed: number; waiting: boolean }> {
    const found = await this.uow.runFor(organizationId, async () =>
      this.recordings.anyWritten(AT_ONCE),
    );
    for (const { id, storageKey } of found) {
      // oxlint-disable-next-line no-await-in-loop -- one connection to the storage is enough
      await this.files.delete(storageKey);
      // oxlint-disable-next-line no-await-in-loop
      await this.uow.runFor(organizationId, async () =>
        this.recordings.remove(id),
      );
    }
    const waiting = await this.uow.runFor(organizationId, async () =>
      this.recordings.isAnyLeft(),
    );
    return { removed: found.length, waiting };
  }

  private async deleteEndedBefore(
    organizationId: string,
    before: Date,
  ): Promise<number> {
    let deleted = 0;
    let found: number;
    do {
      // oxlint-disable-next-line no-await-in-loop -- the next ones only when these are hidden
      found = await this.uow.runFor(organizationId, async () => {
        const ids = await this.recordings.endedBefore(before, AT_ONCE);
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        for (const id of ids) await this.delete(id);
        return ids.length;
      });
      deleted += found;
    } while (found === AT_ONCE);
    return deleted;
  }
}
