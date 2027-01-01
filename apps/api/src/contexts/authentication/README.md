# authentication

Who may have an account, and what belongs to a person and not to an organization.

Level 2: it asks only `organizations`. Everybody else hears from it by an event ([the levels](../../../docs/architecture.md)).

## Glossary

| Word          | What it means here                                                   |
| ------------- | -------------------------------------------------------------------- |
| Account       | A person who can log in. The database calls it a user                |
| Registration  | How somebody new gets an account: by signing up, or by an invitation |
| Vouched for   | Somebody else made the account, and nobody has proven the address    |
| Second factor | A code from the phone, asked for after the password                  |

## Features

- [registration](features/registration/README.md): who may create an account, and account invitations.
- [profile](features/profile/README.md): the own account, its sessions, and proving an address.
- [organization-invitations](features/organization-invitations/README.md): inviting people into an organization, and joining it.
- [added-members](features/added-members/README.md): adding people who get no email, with a temporary password.
- [member-sessions](features/member-sessions/README.md): signing members out, and one device for each person.
- [accounts](features/accounts/README.md): accounts that somebody else makes.
- [open-logins](features/open-logins/README.md): which logins still count, for what belongs to a login.
- [platform-accounts](features/platform-accounts/README.md): the accounts of everybody, for the operations console.
