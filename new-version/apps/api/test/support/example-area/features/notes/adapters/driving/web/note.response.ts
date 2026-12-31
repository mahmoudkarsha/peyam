import type { Note, NoteStatus } from "../../../domain/note.js";

/** A note, as the contract describes it. */
export interface NoteResponse {
  id: string;
  title: string;
  status: NoteStatus;
  readerCount: number;
}

/** Leaves out what the caller knows already. */
export function toNoteResponse({ state }: Note): NoteResponse {
  const { id, title, status, readerCount } = state;
  return { id, title, status, readerCount };
}
