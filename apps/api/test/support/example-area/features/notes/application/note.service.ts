import { randomUUIDv7 } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import type { Page } from "@/shared/http/page.js";
import { NoteShared } from "../../../shared/integration-events.js";
import { NoteNotFoundError } from "../domain/note.errors.js";
import { Note } from "../domain/note.js";
import { NoteRepository } from "./ports/note.repository.js";

/** Writes, shows and shares notes. One method for each use case, and each is one transaction (DES-HEX-06). */
@Injectable()
export class NoteService {
  private readonly logger = new Logger(NoteService.name);

  constructor(
    private readonly notes: NoteRepository,
    private readonly events: EventPublisher,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** Writes a note. The same idempotency key gives the note of the first time (API-DES-05). */
  async write(
    { organizationId }: MemberCaller,
    title: string,
    idempotencyKey?: string,
  ): Promise<Note> {
    return this.uow.runFor(organizationId, async () => {
      const before =
        idempotencyKey === undefined
          ? undefined
          : await this.notes.findByIdempotencyKey(idempotencyKey);
      if (before !== undefined) return before;
      const note = Note.write({ id: randomUUIDv7(), organizationId, title });
      await this.notes.add(note, idempotencyKey);
      this.logger.log({ noteId: note.id }, "note written");
      return note;
    });
  }

  /** One page of the organization's notes, the newest first. */
  async list(
    { organizationId }: MemberCaller,
    limit: number,
    cursor?: string,
  ): Promise<Page<Note>> {
    return this.uow.runFor(organizationId, async () =>
      this.notes.list(limit, cursor),
    );
  }

  /** @throws NoteNotFoundError when the organization has no such note. */
  async get({ organizationId }: MemberCaller, id: string): Promise<Note> {
    return this.uow.runFor(organizationId, async () => this.find(id));
  }

  /**
   * Shows a note to everybody, and tells whoever wants to know.
   *
   * @throws NoteNotFoundError when the organization has no such note.
   * @throws NoteAlreadySharedError when everybody can read it already.
   */
  async share({ organizationId }: MemberCaller, id: string): Promise<Note> {
    return this.uow.runFor(organizationId, async () => {
      const note = await this.find(id);
      note.share(new Date());
      await this.notes.save(note);
      // With the change, in its transaction. Who did it comes from the request, and no text of the note goes in.
      await this.audit.record({
        action: "note.shared",
        target: { type: "note", id },
      });
      await this.events.publishReliably(
        note
          .takeEvents()
          .map(
            ({ noteId, at }) =>
              new NoteShared(organizationId, noteId, at.toISOString()),
          ),
      );
      return note;
    });
  }

  private async find(id: string): Promise<Note> {
    const note = await this.notes.find(id);
    if (note === undefined) throw new NoteNotFoundError(id);
    return note;
  }
}
