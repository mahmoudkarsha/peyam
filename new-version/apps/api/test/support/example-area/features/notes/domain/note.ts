import { NoteAlreadySharedError } from "./note.errors.js";
import { NoteWasShared } from "./note.events.js";

/** Who can read a note. */
export type NoteStatus = "PRIVATE" | "SHARED";

/** Everything that is known about a note. */
export interface NoteState {
  readonly id: string;
  readonly organizationId: string;
  readonly title: string;
  readonly status: NoteStatus;
  readonly readerCount: number;
}

/** A short text of an organization. */
export class Note {
  private readonly events: NoteWasShared[] = [];

  private constructor(private current: NoteState) {}

  /** A new note, which only the organization can read. */
  static write(values: Omit<NoteState, "status" | "readerCount">): Note {
    return new Note({ ...values, status: "PRIVATE", readerCount: 0 });
  }

  /** A note that was written before. */
  static restore(state: NoteState): Note {
    return new Note(state);
  }

  get state(): NoteState {
    return this.current;
  }

  get id(): string {
    return this.current.id;
  }

  /**
   * Shows it to everybody.
   *
   * @throws NoteAlreadySharedError when everybody can read it already.
   */
  share(at: Date): void {
    if (this.current.status === "SHARED")
      throw new NoteAlreadySharedError(this.id);
    this.current = { ...this.current, status: "SHARED" };
    this.events.push(new NoteWasShared(this.id, at));
  }

  countReader(): void {
    this.current = {
      ...this.current,
      readerCount: this.current.readerCount + 1,
    };
  }

  /** What happened since the last time somebody asked. */
  takeEvents(): readonly NoteWasShared[] {
    return this.events.splice(0);
  }
}
