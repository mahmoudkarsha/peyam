# Past calls

The calls of somebody's conversations that are over.

A feature of its own, like [changes](../changes/README.md): one list over all conversations of a person. In the area `chat`, because the
messages are kept here. `calls` keeps a call for one day only.

## Responsibilities

- `GET /v1/past-calls`, also only the missed ones.

Not responsible for: writing the message of a call ([messages](../messages/README.md)), calls that go on, recordings.

## Public API

None.

## Business rules

1. Only the calls of conversations that the person is in now. Who left a group sees none of them; a direct conversation stays, also when the
   other one left.
2. Nothing from before they joined.
3. A deleted message of a call isn't in it.
4. Missed: nobody answered, and somebody else started it.
5. It says that a call was recorded, and never where the recording is ([ADR 0006](../../../../../../../docs/adr/0006-recordings-belong-to-the-organization.md)).
6. The name of an erased account is empty.

## Data

None of its own. It reads the tables of [conversations](../conversations/README.md) and [messages](../messages/README.md).

Personal data: none of its own.

## Dependencies

- [conversations](../conversations/README.md): the names of people.
