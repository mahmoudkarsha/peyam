# organizations

The customers and their organizations, and the record of who changed what.

Level 1: it asks no other area. Everybody else hears from it by an event ([the levels](../../../docs/architecture.md)).

## Glossary

| Word         | What it means here                                                 |
| ------------ | ------------------------------------------------------------------ |
| Customer     | Who pays. Has one organization, or more when a super admin says so |
| Organization | A group of members with data of its own                            |
| Member       | A person in an organization: owner, admin or member                |
| Handle       | The short name of a member in one organization, `@azad`            |
| Plan         | What a customer may use: people, storage, recording                |
| Subscription | The plan of one customer, and until when it is paid                |
| Standing     | Whether an organization may be used: not suspended, not deleted    |

## Features

- [organization-standing](features/organization-standing/README.md): suspends an organization, and says whether it may be used.
- [customers](features/customers/README.md): the customers and organizations of the whole platform, for the operations console.
- [subscriptions](features/subscriptions/README.md): plans, what each customer may use and until when, payments.
- [members](features/members/README.md): who is in an organization, and as what.
- [member-profiles](features/member-profiles/README.md): what colleagues see of each other.
- [organization-settings](features/organization-settings/README.md): what the owners decide for everybody, and the notice about recording.
- [organization-creation](features/organization-creation/README.md): a further organization, or the first one after a sign-up.
- [data-deletion](features/data-deletion/README.md): deletes an organization or a whole customer, and 30 days later the data.
- [audit-log](features/audit-log/README.md): who changed what.
