import { Injectable } from "@nestjs/common";
import { OrganizationBook } from "./ports/organization-book.js";
import { PlatformUsers } from "./ports/platform-users.js";
import { type QueueNumbers, Queues } from "./ports/queues.js";

/** The numbers of the whole platform. */
export interface PlatformNumbers {
  readonly organizations: number;
  readonly users: number;
  /** Undefined when Redis doesn't answer. */
  readonly queues: readonly QueueNumbers[] | undefined;
}

/** Counts what is on the platform. */
@Injectable()
export class PlatformOverview {
  constructor(
    private readonly organizations: OrganizationBook,
    private readonly users: PlatformUsers,
    private readonly queues: Queues,
  ) {}

  async get(): Promise<PlatformNumbers> {
    const [organizations, users, queues] = await Promise.all([
      this.organizations.count(),
      this.users.count(),
      this.queues.numbers(),
    ]);
    return { organizations, users, queues };
  }
}
