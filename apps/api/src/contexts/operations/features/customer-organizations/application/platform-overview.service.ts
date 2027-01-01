import { Injectable } from "@nestjs/common";
import { OrganizationBook } from "./ports/organization-book.js";
import { PlatformActivity } from "./ports/platform-activity.js";
import { PlatformUsers } from "./ports/platform-users.js";
import { type QueueNumbers, Queues } from "./ports/queues.js";

const DAY_MS = 24 * 60 * 60_000;

/** The numbers of the whole platform. */
export interface PlatformNumbers {
  readonly organizations: number;
  readonly users: number;
  /** Undefined when Redis doesn't answer. */
  readonly onlineUsers: number | undefined;
  readonly messageCountLastDay: number;
  /** Undefined when Redis doesn't answer. */
  readonly queues: readonly QueueNumbers[] | undefined;
}

/** Counts what is on the platform. */
@Injectable()
export class PlatformOverview {
  constructor(
    private readonly organizations: OrganizationBook,
    private readonly users: PlatformUsers,
    private readonly activity: PlatformActivity,
    private readonly queues: Queues,
  ) {}

  async get(now = new Date()): Promise<PlatformNumbers> {
    const [organizations, users, onlineUsers, messageCountLastDay, queues] =
      await Promise.all([
        this.organizations.count(),
        this.users.count(),
        this.activity.online(),
        this.activity.messagesSince(new Date(now.getTime() - DAY_MS)),
        this.queues.numbers(),
      ]);
    return { organizations, users, onlineUsers, messageCountLastDay, queues };
  }
}
