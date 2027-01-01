---
status: "accepted"
date: 2026-12-31
---

# Recordings belong to the organization, and the platform can't reach them

## Context and Problem Statement

The old version lets a platform administrator list, play and delete the recordings of every organization, switch recording on for it, and sign in as one of its users. The owner decided that the operations console is an app of its own and has no way to recordings.

## Considered Options

- No way at all: no endpoint, page, query, log or export of the platform
- With the agreement of the customer, for a limited time

## Decision Outcome

Chosen option: "No way at all".

- Only owners of an organization see, play, download and delete its recordings, and only they switch recording on or off and say how long recordings are kept.
- The console shows only numbers: how many, and how much space they use.
- Nobody can sign in as somebody else. The endpoints of the login library that would allow it are closed, and so are its ways to list or change people around our own rules.
- When a customer is erased, a job removes the recordings. Nobody sees them for that.

### Consequences

- Good, because a customer can be told the truth: "we can't watch your calls"
- Bad, because we can't help with a recording that doesn't play. The owner has to send it to us
- Whoever has the server itself has the disk. That is access to the server, not a function of the product, and `docs/personal-data.md` says so
- **A risk that remains:** the first owner of a customer can be made with a temporary password, and the super admin who made it knows it. Until that owner chooses a password of their own, this super admin could log in as them, choose one in their place, and see what an owner sees. The owner of the product wants this way. What stands against it:
  - Before the password is changed, the account can do nothing else. If somebody else changed it, the real owner can't log in with the temporary one, and notices
  - Every other owner gets an email when somebody is added as an owner or becomes one
  - An owner who has just replaced a temporary password is told who else is an owner
  - Adding people, every role and every recording that somebody opens are written down for the owners
  - An invitation by email has no such risk, because nobody but the owner ever knows the password. Take it wherever it is possible
- **A second one:** whoever changes the mail server could read the links for a new password. It is accepted too, and what stands against it is in [ADR 0008](0008-the-mail-server-is-set-in-the-console.md#consequences): above all the second step of the owner

### Confirmation

A test calls every endpoint of the platform and of the login library as a super admin, and finds no recording, no name of a file and no address of one. Another one tries to become somebody else.
