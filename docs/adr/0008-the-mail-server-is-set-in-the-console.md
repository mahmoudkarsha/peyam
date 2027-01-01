---
status: "accepted"
date: 2027-01-01
---

# The mail server and the limits are set in the operations console, not on the server

## Context and Problem Statement

The guide keeps the mail server in the variables of the server (DES-MAIL-02). Changing it there needs somebody with access to the server and a restart, which ends calls that go on. The API of the new version already reads the mail server and the limit for one address from what a super admin stored. This page writes the decision down. Hevkar decided the same.

## Considered Options

- Everything stays a variable
- The console wins, and the variables stay as a fallback
- What doesn't concern the server itself is only in the console

## Decision Outcome

Chosen option: "What doesn't concern the server itself is only in the console", because then there is one place to look.

| Group                  | What                                                                             | Where it is                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| For the whole platform | The mail server, the limit for one address, whether people can sign up           | In the database, changed by a super admin. The password of the mail server is encrypted with `PII_KEYS` |
| For the server         | Database, Redis, storage, keys, addresses, ports, the media server and the relay | Variables. The app needs them before it can read its database, or they belong to other containers too   |

- There is **no** `SMTP_…` and no `MAIL_FROM` in the Compose files. A server starts without a mail server, and the first super admin comes by a link that a command prints.
- A developer's computer and the tests have `MAIL_CATCHER`. A server refuses to start with it.
- The media server and the relay stay variables: the containers that run them need the same keys, and a container can't read the database of the app.

### Consequences

- Good, because changing the mail server doesn't cut off a call
- Bad, because nobody gets an email until a super admin has stored a mail server. [go-live.md](../go-live.md) has a line for it
- **A risk that the owner of the product accepts** (2027-01-01: in the console, and no lock on the server): every link for a new password goes through the mail server. So a super admin, or somebody who took over the account of one, could enter a mail server of their own, ask for a new password for an owner of a customer, read the link, log in as that owner and see what an owner sees, recordings too. What stands against it:
  - **The second step of the owner.** With it, a new password alone lets nobody in, and no super admin can switch it off for them. An owner **without** one isn't protected, so tell every owner to switch it on
  - A change needs the password and the code of the super admin, each time
  - It is in the audit log, and every super admin gets an email about it through the mail server from before. With only one super admin, nobody else hears of it
  - The real owner can't log in with their old password any more, and notices
- Bad, because a backup that is brought back has the mail server of its day, also on a practice server ([server-lost.md](../runbooks/server-lost.md#practise-it))

### Confirmation

`guide check` compares the settings of the API with the Compose file. A test of the API shows that a server refuses `MAIL_CATCHER`. Another one shows that a link for a new password lets nobody in who has a second step.
