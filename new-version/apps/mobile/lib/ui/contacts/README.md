# Contacts

The people that somebody saved, with their account.

## Responsibilities

- Adding by handle, removing, opening the direct conversation, who is online

Not responsible for:

- Managing the members of the organization

## Public API

| Name             | Kind   | Purpose            |
| ---------------- | ------ | ------------------ |
| `ContactsScreen` | screen | Used by the router |

## Business rules

1. A person is found only by the whole handle.
2. The list is the account's: the same on every phone and in the browser. The phone keeps a copy for when there
   is no connection, and deletes the copy at the logout.

## Data

A copy of the saved people, encrypted on the phone.

Personal data: Names, handles and pictures of members (SEC-PII-02).

## Dependencies

`data/repositories/chat`.
