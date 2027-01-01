import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { NoteNotFoundError } from "../domain/note.errors.js";
import { NoteRepository } from "./ports/note.repository.js";

/** The job that counts one more reader. */
export const COUNT_READERS = "count-readers";

/** Counts who reads a shared note. Nobody waits for it, so a worker does it. */
@Injectable()
export class NoteReadersService {
  constructor(
    private readonly notes: NoteRepository,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  async countReadersLater(organizationId: string, id: string): Promise<void> {
    await this.uow.runFor(organizationId, async () =>
      this.outbox.add({
        kind: "job",
        name: COUNT_READERS,
        subject: id,
        data: {},
      }),
    );
  }

  /** @throws NoteNotFoundError when the organization has no such note. */
  async countReader(organizationId: string, id: string): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      const note = await this.notes.find(id);
      if (note === undefined) throw new NoteNotFoundError(id);
      note.countReader();
      await this.notes.save(note);
    });
  }
}
