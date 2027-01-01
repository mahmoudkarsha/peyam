import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  type PlanLetter,
  PlanMail,
  SEND_PLAN_EMAIL,
} from "../../../application/ports/plan-mail.js";

const OWNERS = `select distinct m.user_id as id from members m join organizations o on o.id = m.organization_id
  where o.customer_id = $1 and o.deleted_at is null and m.role = 'owner' order by id`;
const SUPER_ADMINS = `select id from users where role = 'super-admin'
  and not (coalesce(banned, false) and coalesce(ban_expires_at > now(), true)) order by id`;

/** Saves one job for each person, so that an address that fails stops no other. */
@Injectable()
export class OutboxPlanMail extends PlanMail {
  constructor(
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  async toOwners(letter: PlanLetter): Promise<void> {
    await this.send(letter, OWNERS, [letter.customerId]);
  }

  async toSuperAdmins(letter: PlanLetter): Promise<void> {
    await this.send(letter, SUPER_ADMINS, []);
  }

  private async send(
    letter: PlanLetter,
    people: string,
    values: readonly string[],
  ): Promise<void> {
    for (const { id } of await this.uow.query<{ id: string }>(people, values))
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
      await this.outbox.add({
        kind: "job",
        name: SEND_PLAN_EMAIL,
        subject: id,
        data: letter,
      });
  }
}
