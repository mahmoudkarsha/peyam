# live

The live connection and the store that works without one, for the features of the chat and later of calls.

| File             | What it has                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `messages.ts`    | The messages of `contracts/asyncapi.yaml` as types, over the types of the generated client               |
| `connection.ts`  | Socket.IO with a new ticket for every connection, answers with `ok`, connecting again, the end's reasons |
| `live.ts`        | The one connection of the tab: `sendLive`, `isLive`, its state                                           |
| `local-store.ts` | IndexedDB of one person: the read history and the waiting messages. Deleted at the logout                |

`features/messages` opens the connection. Never log a ticket, an ID or a text.
