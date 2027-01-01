# Organization export

The file with everything that an organization has written, for its owners.

## Responsibilities

- Sending the organization, its members, conversations and messages as lines of JSON, while they are read.

Not responsible for: reading the chat ([export](../export/README.md)).

## Public API

None.

## Business rules

1. Only owners get it, at most 5 times in an hour for an organization (`RATE_LIMITED`).
2. The order is organization, members, conversations, messages, and at last a line with `END`. A file without that line isn't complete: something failed on the way, and the connection was cut.
3. Each export is in the audit log as `organization.exported`, before its first line.
4. Files are named and aren't in it. Recordings aren't in it either, and there is no link to one: a message of a call says only `recorded`.
5. It reads 200 things at a time and goes on only when the reader has taken them, so a large organization needs no more memory than a small one. It stops when the reader leaves, or takes nothing for a minute.
6. Before each part it asks again what the guards asked at the start: a login that ended, a role that was taken or a suspended organization stops it, and the line `END` is missing.
7. What changes while it runs can be in it or not: it isn't a picture of one moment.

## Data

None of its own.

Personal data: what it sends has names, addresses and everything that was written. It is kept nowhere here.

## Dependencies

- `authentication`: whether the login still counts, and what it may do.
- `organizations`: the name and the members.
- [export](../export/README.md): the conversations and messages.
