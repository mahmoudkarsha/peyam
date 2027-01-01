# Contacts

The people that somebody saved, on this phone only.

## Responsibilities

- Adding by handle, removing, opening the direct conversation, who is online

Not responsible for:

- Managing the members of the organization

## Public API

| Name | Kind | Purpose |
|---|---|---|
| `ContactsScreen` | screen | Used by the router |

## Business rules

1. A person is found only by the whole handle.
2. The list is deleted at the logout.

## Data

The saved people, encrypted on the phone.

Personal data: Names, handles and pictures of members (SEC-PII-02).

## Dependencies

`data/repositories/chat`.
