import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { cursorOf, type Page, readCursor } from "@/shared/http/page.js";
import {
  ContactNotFoundError,
  ContactsFullError,
  MAX_CONTACTS,
} from "../domain/contact.errors.js";
import { ContactRepository } from "./ports/contact.repository.js";
import { PeopleRepository } from "./ports/people.repository.js";
import type { MemberProfile } from "./ports/profile.repository.js";

/** The colleagues that a member wants to have at hand. Nobody else sees who they are. */
@Injectable()
export class ContactService {
  constructor(
    private readonly contacts: ContactRepository,
    private readonly people: PeopleRepository,
    private readonly uow: UnitOfWork,
  ) {}

  /** By name. */
  async list(
    { id, organizationId }: MemberCaller,
    { limit, cursor }: { readonly limit: number; readonly cursor?: string },
  ): Promise<Page<MemberProfile>> {
    const after =
      cursor === undefined ? undefined : readCursor(cursor, ["text", "id"]);
    const found = await this.uow.runFor(organizationId, async () =>
      this.contacts.list(organizationId, id, { after, limit: limit + 1 }),
    );
    const page = found.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map(({ profile }) => profile),
      ...(found.length > limit &&
        last !== undefined && {
          nextCursor: cursorOf(last.place, last.profile.userId),
        }),
    };
  }

  /**
   * Changes nothing when they are in it already.
   *
   * @throws ContactNotFoundError when there is no such person in the organization.
   * @throws ContactsFullError
   */
  async add(
    { id, organizationId }: MemberCaller,
    userId: string,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      // They stay a member until this is saved, so that `forget` finds the row.
      const [member] = await this.people.holdMembers(organizationId, [userId]);
      if (member === undefined) throw new ContactNotFoundError();
      await this.contacts.hold(organizationId, id);
      if (await this.contacts.has(organizationId, id, userId)) return;
      if ((await this.contacts.count(organizationId, id)) >= MAX_CONTACTS)
        throw new ContactsFullError();
      await this.contacts.add(organizationId, id, userId);
    });
  }

  /** Also when they weren't in it. */
  async remove(
    { id, organizationId }: MemberCaller,
    userId: string,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () =>
      this.contacts.remove(organizationId, id, userId),
    );
  }

  /** With the membership: whom they had, and who had them. What was added after they came back stays. */
  async forget(
    organizationId: string,
    userId: string,
    leftAt: Date,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () =>
      this.contacts.removePerson(organizationId, userId, leftAt),
    );
  }
}
