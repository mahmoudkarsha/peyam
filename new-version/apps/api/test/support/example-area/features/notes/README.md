# notes

Writes, shows and shares notes. Sharing is written to the audit log (`note.shared`).

| Event        | How                       | Who listens                                    |
| ------------ | ------------------------- | ---------------------------------------------- |
| `NoteShared` | Reliably, with the change | This feature: it sends the job `count-readers` |
