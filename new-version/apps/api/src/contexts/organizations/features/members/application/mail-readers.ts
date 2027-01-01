import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type MailReader,
  MailReaderRepository,
} from "./ports/mail-reader.repository.js";

/**
 * Whom another area writes to, and in which language. Only for the server itself: nobody is shown an address from here. Each call joins the
 * caller's transaction.
 */
@Injectable()
export class MailReaders {
  constructor(
    private readonly readers: MailReaderRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async owners(organizationId: string): Promise<MailReader[]> {
    return this.uow.run(async () =>
      this.readers.find(organizationId, { role: "OWNER" }),
    );
  }

  /** Undefined when they are no member (any more). */
  async member(
    organizationId: string,
    userId: string,
  ): Promise<MailReader | undefined> {
    const [found] = await this.uow.run(async () =>
      this.readers.find(organizationId, { userId }),
    );
    return found;
  }

  /** A part of all members. An empty one is the end. */
  async membersAfter(
    organizationId: string,
    after: string | undefined,
    limit: number,
  ): Promise<MailReader[]> {
    return this.uow.run(async () =>
      this.readers.find(organizationId, { after, limit }),
    );
  }

  /** Where somebody is a member. */
  async organizationsOf(userId: string): Promise<string[]> {
    return this.uow.run(async () => this.readers.organizationsOf(userId));
  }

  /** What an email calls the organization. Undefined when it is gone. */
  async nameOf(organizationId: string): Promise<string | undefined> {
    return this.uow.run(async () => this.readers.nameOf(organizationId));
  }
}
