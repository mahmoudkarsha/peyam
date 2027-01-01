/** A note was shown to everybody. This event stays in the feature; what other areas hear is `NoteShared` (DES-DDD-06a). */
export class NoteWasShared {
  constructor(
    readonly noteId: string,
    readonly at: Date,
  ) {}
}
