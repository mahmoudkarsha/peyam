import { Injectable } from "@nestjs/common";
import { ListensTo } from "@/shared/events/listens-to.js";
import { MemberLeft } from "../../../../../shared/integration-events.js";
import { ContactService } from "../../../application/contacts.service.js";

/** Contacts end with the membership. */
@Injectable()
export class MemberLeftListener {
  constructor(private readonly contacts: ContactService) {}

  @ListensTo(MemberLeft)
  async handle({ organizationId, userId, leftAt }: MemberLeft): Promise<void> {
    await this.contacts.forget(organizationId, userId, new Date(leftAt));
  }
}
