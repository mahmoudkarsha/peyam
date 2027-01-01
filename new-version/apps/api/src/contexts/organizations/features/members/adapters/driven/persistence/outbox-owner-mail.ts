import { Injectable } from "@nestjs/common";
import { Outbox } from "@/shared/messaging/outbox.js";
import { MailReaderRepository } from "../../../application/ports/mail-reader.repository.js";
import {
  type NewOwnerLetter,
  OwnerMail,
  SEND_NEW_OWNER_EMAIL,
} from "../../../application/ports/owner-mail.js";

/** Saves one job for each owner, so that an address that fails stops no other. */
@Injectable()
export class OutboxOwnerMail extends OwnerMail {
  constructor(
    private readonly outbox: Outbox,
    private readonly readers: MailReaderRepository,
  ) {
    super();
  }

  async tellOwners(letter: NewOwnerLetter): Promise<void> {
    const { organizationId, newOwnerId } = letter;
    const owners = await this.readers.find(organizationId, { role: "OWNER" });
    for (const { userId } of owners)
      if (userId !== newOwnerId)
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        await this.outbox.add({
          kind: "job",
          name: SEND_NEW_OWNER_EMAIL,
          subject: userId,
          data: letter,
        });
  }
}
