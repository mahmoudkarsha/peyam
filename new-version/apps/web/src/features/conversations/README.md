# Conversations

The chats of an organization: the list, who is in them, and what may be done with them. The messages inside one are the
feature `messages`.

## Responsibilities

- The list beside the open conversation, with previews, unread counts, pictures, presence and search; a phone shows one of
  them.
- A new direct conversation by handle, a new group or channel, and the information about one: members, roles, adding,
  removing, leaving, deleting, the name and the picture.
- The contacts, which the server keeps: the same in the browser and on the phone, also after a logout.

Not responsible for: messages and the live connection (messages, `shared/live`), calls, and the people of the organization
(administration).

## Public API

See `index.ts`: the two loaders, the info sheet, the avatars and labels, and what `messages` writes into the list when
something arrives.

## Business rules

1. A phone shows the list or the open conversation, never both. The address says which one.
2. A direct conversation is named after the other person.
3. People are chosen from the contacts, which are filtered by name or handle.
4. Who is online is asked for everybody who is loaded, 100 at a time.

## Data

The list and the contacts are copied into the offline store of `shared/live`, which is deleted at the logout. The contacts
themselves are at the server (`/v1/me/contacts`).

Personal data: names and last messages, in the browser of the person.

## Dependencies

authentication (who is signed in).
