import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  assertFits,
  fits,
  type Stored,
  totalOf,
} from "../domain/storage-room.js";
import { StorageLedger } from "./ports/storage-ledger.js";
import { StorageLimits } from "./ports/storage-limits.js";

/**
 * How much room an organization has, and what takes it: files and recordings together. Every call joins the caller's transaction.
 * The platform's side reads only {@link StorageUsage}.
 */
@Injectable()
export class StorageRoom {
  constructor(
    private readonly ledger: StorageLedger,
    private readonly limits: StorageLimits,
    private readonly uow: UnitOfWork,
  ) {}

  /** Whether this many bytes more fit at this moment. Nothing is kept free. */
  async hasRoomFor(organizationId: string, bytes: number): Promise<boolean> {
    return this.uow.runFor(organizationId, async () =>
      fits(
        await this.ledger.find(organizationId),
        bytes,
        await this.limits.of(organizationId),
      ),
    );
  }

  /** What the plan allows, in bytes. Undefined when there is no limit. */
  async limitOf(organizationId: string): Promise<number | undefined> {
    return this.uow.runFor(organizationId, async () =>
      this.limits.of(organizationId),
    );
  }

  /**
   * A recording was stored, or deleted when `bytes` is negative. It counts also when there is no room: a call that must be recorded is
   * recorded all the same.
   */
  async countRecording(organizationId: string, bytes: number): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      await this.ledger.hold(organizationId);
      await this.change(organizationId, { recordings: bytes });
    });
  }

  /** Looks without waiting for others, so that a full organization causes no further work. */
  async assertFits(organizationId: string, bytes: number): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      assertFits(
        await this.ledger.find(organizationId),
        bytes,
        await this.limits.of(organizationId),
      );
    });
  }

  /**
   * One file after the other for each organization, until the transaction ends. So two at the same moment never go over the limit
   * together.
   */
  async wait(organizationId: string): Promise<void> {
    await this.ledger.hold(organizationId);
  }

  /** @throws StorageFullError when it doesn't fit. */
  async take(organizationId: string, bytes: number): Promise<void> {
    await this.assertStillFits(organizationId, bytes);
    await this.change(organizationId, { files: bytes });
  }

  /**
   * Whether the organization is within its limit, with what it has and these bytes. What is stored can't change until the transaction
   * ends.
   *
   * @throws StorageFullError when it isn't.
   */
  async assertStillFits(organizationId: string, more = 0): Promise<void> {
    const stored = await this.ledger.hold(organizationId);
    assertFits(stored, more, await this.limits.of(organizationId));
  }

  async giveBack(organizationId: string, bytes: number): Promise<void> {
    if (bytes === 0) return;
    await this.ledger.hold(organizationId);
    await this.change(organizationId, { files: -bytes });
  }

  /** Puts a wrong sum right. The caller waited for the others with {@link wait}. */
  async correct(organizationId: string, bytes: number): Promise<void> {
    await this.change(organizationId, { files: bytes });
  }

  private async change(
    organizationId: string,
    by: Partial<Stored>,
  ): Promise<void> {
    await this.ledger.change(organizationId, by);
    const stored = await this.ledger.find(organizationId);
    await this.limits.note(organizationId, totalOf(stored));
  }
}

/** The one number that others read, also the platform's side: never which files there are, or how much of it are recordings. */
@Injectable()
export class StorageUsage {
  constructor(
    private readonly ledger: StorageLedger,
    private readonly uow: UnitOfWork,
  ) {}

  /** In bytes: files, pictures and recordings together. */
  async usedBytes(organizationId: string): Promise<number> {
    return this.uow.runFor(organizationId, async () =>
      totalOf(await this.ledger.find(organizationId)),
    );
  }
}
