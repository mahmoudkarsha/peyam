# Changes

What an app missed in all conversations of its person while it was away.

## Responsibilities

- `GET /v1/changes`: conversations, messages and removals since a cursor, as they are now.

Not responsible for: telling people at once (the live connection).

## Public API

None. `GET /v1/conversations` gives the first cursor.

## Business rules

1. Nothing is lost, also not what was being stored at the moment of the last request. In rare cases something comes twice.
2. Nothing from before somebody joined is in it, also not as a quote.
3. A list in several parts ends where it ended for its first part. Its last part says `hasMore`, so that the app asks at once for what came meanwhile.
4. A cursor counts for 7 days, and only for the database that it was made for: a backup in a new database counts its transactions anew (`CHANGES_CURSOR_EXPIRED`).
5. With more than 256 members, the receipts of others don't make a conversation new.

## How it works

A time or a counter would lose something: a transaction that began earlier can end later. So each row has the number of the transaction that changed it last, and a cursor is what Postgres calls a snapshot: which transactions had ended at a moment. New is what had not ended at the snapshot of the cursor, and has ended at the one of this request.

The conversations come in the order of their IDs, the messages in the order of their changes.

## Data

None of its own. It reads the tables of the other features of the chat.

Personal data: none of its own.

## Dependencies

- [conversations](../conversations/README.md): how a conversation looks.
