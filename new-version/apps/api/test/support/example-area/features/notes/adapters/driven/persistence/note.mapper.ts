import { Note } from "../../../domain/note.js";
import type { NoteOrmModel } from "./note.orm-model.js";

/** The row as the domain knows it. */
export function toNote(row: NoteOrmModel): Note {
  const { id, organizationId, title, status, readerCount } = row;
  return Note.restore({ id, organizationId, title, status, readerCount });
}

/** The columns of a new row. */
export function toRow({ state }: Note, idempotencyKey?: string) {
  const now = new Date();
  return {
    ...state,
    idempotencyKey: idempotencyKey ?? null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}
