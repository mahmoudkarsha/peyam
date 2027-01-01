# Messages

What people write in their conversations, and how far everybody has read.

## Responsibilities

- Sending, editing, deleting and listing messages.
- Receipts, and what lasts only for a moment: typing and asking for attention.
- The message about a call, which the server writes.
- What a notification about a message says, and whom it is for.

Not responsible for: who is in a conversation ([conversations](../conversations/README.md)), the files themselves.

## Public API

| Name             | Kind    | Purpose                                       |
| ---------------- | ------- | --------------------------------------------- |
| `CallMessages`   | Service | Writes the message about a call, for `calls`  |
| `MessageNotices` | Service | What to say about a message, and whom to tell |

`MessageSending` and `ReceiptService` are the same for HTTP and for the live connection. `AttentionService` is only for the live one.

## Business rules

1. The numbers of a conversation have no gap, also when many write at once: each waits for the one before, and a message that fails takes no number.
2. Sent again with the same `clientMessageId`, a message is there once, and nobody is told twice. The ID of somebody else's message is refused.
3. `TEXT` needs a text, `LIKE` nothing, every other type a file of the sender that is ready. Nobody sends a `CALL`.
4. Only admins write in a channel.
5. An answer quotes a message of the same conversation that its writer may read. Who joined after the quoted message doesn't see what it says.
6. Only the sender edits, and only a text. The sender and the admins of a group delete.
7. A deleted message keeps its number and loses everything else, also in quotes. Its file is free when no other message has it.
8. The numbers of a receipt only go up, and not past the last message. Read also means delivered.
9. Each person hears the lowest receipt of all others, which is another one for whoever is the last.
10. A call marks only itself as read for the caller, and nothing that they haven't seen.
11. Nobody hears of a message from before they joined, also not that it was edited or deleted.
12. Typing is told to the others in the conversation, and not of somebody who can't write in a channel. Asking for attention works only in a direct conversation.
13. The limits (`application/message-limits.ts`) count for a person over all devices. HTTP and the live connection take from the same ones, before the use case.

## Data

`chat.messages`.

Personal data: everything that people write, for their conversations; kept until it is deleted, or the conversation or the organization is.

## Dependencies

- [conversations](../conversations/README.md).
- [files](../files/README.md): what a message takes.
- `ChatLive` ([chat](../../README.md)).
