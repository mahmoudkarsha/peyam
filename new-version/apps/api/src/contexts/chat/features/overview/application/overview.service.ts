import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { StorageRoom, StorageUsage } from "../../files/index.js";
import { type StorageLevel, storageLevelOf } from "../domain/storage-level.js";
import { Activity } from "./ports/activity.js";
import { MemberCrowd } from "./ports/member-crowd.js";

const DAY_MS = 24 * 60 * 60_000;

/** The numbers of an organization, as the contract describes them. */
export interface Overview {
  readonly memberCount: number;
  readonly onlineMemberCount: number;
  readonly conversationCount: number;
  readonly messageCountLastDay: number;
  /** One sum. How much of it are recordings is only for owners, so nobody learns it here (ADR 0006). */
  readonly storage: {
    readonly usedBytes: number;
    readonly limitBytes?: number;
    readonly level: StorageLevel;
  };
}

/** The numbers that owners and admins see first. */
@Injectable()
export class OverviewService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly activity: Activity,
    private readonly crowd: MemberCrowd,
    private readonly usage: StorageUsage,
    private readonly room: StorageRoom,
    private readonly uow: UnitOfWork,
  ) {}

  async of(organizationId: string, now = new Date()): Promise<Overview> {
    const { all, online } = await this.crowd.count(organizationId);
    const { conversations, messages } = await this.uow.runFor(
      organizationId,
      async () => this.activity.since(new Date(now.getTime() - DAY_MS)),
    );
    const usedBytes = await this.usage.usedBytes(organizationId);
    const limitBytes = await this.room.limitOf(organizationId);
    return {
      memberCount: all,
      onlineMemberCount: online,
      conversationCount: conversations,
      messageCountLastDay: messages,
      storage: {
        usedBytes,
        ...(limitBytes !== undefined && { limitBytes }),
        level: storageLevelOf(usedBytes, limitBytes),
      },
    };
  }
}
