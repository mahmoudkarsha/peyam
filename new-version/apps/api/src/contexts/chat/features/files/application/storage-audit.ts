import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { FileScanner } from "@/shared/file-storage/check/file-scanner.js";
import { EachOrganization } from "@/shared/jobs/each-organization.js";
import { FileRepository } from "./ports/file.repository.js";
import { StorageLedger } from "./ports/storage-ledger.js";
import { StorageRoom } from "./storage-room.js";

const WEEK_MS = 7 * 24 * 60 * 60_000;

/** Looks once a day at what nobody would notice: a wrong sum, and a scanner that stopped learning. */
@Injectable()
export class StorageAudit {
  private readonly logger = new Logger(StorageAudit.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly files: FileRepository,
    private readonly ledger: StorageLedger,
    private readonly room: StorageRoom,
    private readonly scanner: FileScanner,
    private readonly organizations: EachOrganization,
    private readonly uow: UnitOfWork,
  ) {}

  async run(now: Date = new Date()): Promise<void> {
    await this.organizations.run(async (organizationId) =>
      this.recount(organizationId),
    );
    await this.askScanner(now);
  }

  /** The sum is changed with every file, so it is right. Should it ever not be, somebody has to hear of it, and it is put right. */
  private async recount(organizationId: string): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      const { files } = await this.ledger.hold(organizationId);
      const counted = await this.files.sumOfStored();
      if (counted === files) return;
      this.logger.error(
        { organizationId, sum: files, counted },
        "the storage of an organization was counted wrong",
      );
      await this.room.correct(organizationId, counted - files);
    });
  }

  /** A scanner whose signatures are old still answers "clean", every time (DEP-CLAMAV-05). */
  private async askScanner(now: Date): Promise<void> {
    try {
      const from = await this.scanner.signaturesFrom();
      if (now.getTime() - from.getTime() > WEEK_MS)
        this.logger.error(
          { from: from.toISOString() },
          "the virus scanner gets no new signatures",
        );
    } catch (error) {
      this.logger.error({ err: error }, "the virus scanner doesn't answer");
    }
  }
}
