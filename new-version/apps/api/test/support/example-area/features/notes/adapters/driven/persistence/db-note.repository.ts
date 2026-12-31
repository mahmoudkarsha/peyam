import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import { save } from "@/shared/database/save.js";
import { mapPage, type Page, pageOf } from "@/shared/http/page.js";
import { NoteRepository } from "../../../application/ports/note.repository.js";
import type { Note } from "../../../domain/note.js";
import { toNote, toRow } from "./note.mapper.js";
import { NoteOrmModel } from "./note.orm-model.js";

/** Keeps the notes in Postgres, which shows only those of the organization that is working. */
@Injectable()
export class DbNoteRepository extends NoteRepository {
  constructor(private readonly em: EntityManager) {
    super();
  }

  async find(id: string): Promise<Note | undefined> {
    const row = await this.em.findOne(NoteOrmModel, { id });
    return row === null ? undefined : toNote(row);
  }

  async findByIdempotencyKey(
    idempotencyKey: string,
  ): Promise<Note | undefined> {
    const row = await this.em.findOne(NoteOrmModel, { idempotencyKey });
    return row === null ? undefined : toNote(row);
  }

  async list(limit: number, cursor?: string): Promise<Page<Note>> {
    const rows = await this.em.find(
      NoteOrmModel,
      cursor === undefined ? {} : { id: { $lt: cursor } },
      { orderBy: { id: "desc" }, limit: limit + 1 },
    );
    return mapPage(pageOf(rows, limit), toNote);
  }

  async add(note: Note, idempotencyKey?: string): Promise<void> {
    this.em.create(NoteOrmModel, toRow(note, idempotencyKey), {
      persist: true,
    });
    await save(this.em);
  }

  async save({ id, state }: Note): Promise<void> {
    // The row that was read before: it knows its version.
    const row = await this.em.findOneOrFail(NoteOrmModel, { id });
    row.status = state.status;
    row.readerCount = state.readerCount;
    await save(this.em);
  }
}
