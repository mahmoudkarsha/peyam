/** Everybody can read a note now. Other areas hear of it, so its fields are a promise to them. */
export class NoteShared {
  constructor(
    readonly organizationId: string,
    readonly noteId: string,
    /** ISO 8601: an event can travel as a job, and a `Date` would arrive as a text. */
    readonly sharedAt: string,
  ) {}
}
