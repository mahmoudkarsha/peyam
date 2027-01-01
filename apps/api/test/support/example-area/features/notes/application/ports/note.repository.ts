import type { Page } from "@/shared/http/page.js";
import type { Note } from "../../domain/note.js";

/** Keeps the notes. Every call is inside `runFor(organizationId, …)`, so it only finds the notes of that organization. */
export abstract class NoteRepository {
  abstract find(id: string): Promise<Note | undefined>;
  abstract findByIdempotencyKey(key: string): Promise<Note | undefined>;
  abstract list(limit: number, cursor?: string): Promise<Page<Note>>;
  abstract add(note: Note, idempotencyKey?: string): Promise<void>;
  abstract save(note: Note): Promise<void>;
}
