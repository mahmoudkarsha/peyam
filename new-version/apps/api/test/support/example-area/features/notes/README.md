# notes

Writes, shows and shares notes. Sharing is written to the audit log (`note.shared`).

| Live message        | Who sends it               | What follows                                      |
| ------------------- | -------------------------- | ------------------------------------------------- |
| `NOTE_READING_SEND` | A client that shows a note | The others in the organization get `NOTE_READING` |

| Event        | How                       | Who listens                                    |
| ------------ | ------------------------- | ---------------------------------------------- |
| `NoteShared` | Reliably, with the change | This feature: it sends the job `count-readers` |
