# Export

Everything of the chat of one organization, for its owner.

## Responsibilities

- Reading conversations with their members, and messages, part by part.

Not responsible for: who may ask, the file, and the note in the audit log. Whoever calls it does that.

## Public API

| Name                       | Kind    | Purpose                                             |
| -------------------------- | ------- | --------------------------------------------------- |
| `ChatExport.conversations` | Service | With their members, in the order of the IDs         |
| `ChatExport.messages`      | Service | As the contract shows them, in the order of the IDs |

## Business rules

1. It is the only way on which somebody who isn't in a conversation gets its messages.
2. What was deleted isn't in it.

## Data

None of its own.

Personal data: everything that people wrote, for the export that an owner asks for.

## Dependencies

- [conversations](../conversations/README.md): the members and their names.
