---
status: "accepted"
date: 2027-01-01
---

# The product is called Talk, and its database keeps the name Peyam

## Context and Problem Statement

Peyam is now called Newstarters Talk. The old name stood in the packages, images, app ID, server paths, database, buckets and local stacks. Which of them change?

## Considered Options

- Change everything except the database, the buckets and the local stacks
- Change everything
- Change only the name that people see

## Decision Outcome

Chosen option: "Change everything except the database, the buckets and the local stacks", because merged migrations name the login `peyam_app`, and a merged migration is never changed. Nobody who uses the product sees these names.

| What                                 | Name                                                |
| ------------------------------------ | --------------------------------------------------- |
| What people see (`PLATFORM_NAME`)    | Newstarters Talk                                    |
| Project, telemetry, paths on servers | `newstarters-talk`                                  |
| Images in the registry               | `<registry>/talk/<app>`                             |
| Packages                             | `@newstarters/talk-…`                               |
| Phone app                            | `de.newstarters.talk`                               |
| Database and its logins (`DB_NAME`)  | `peyam`, `peyam_owner`, `peyam_app`, `peyam_backup` |
| Buckets                              | `peyam-files`, `peyam-files-public`                 |
| Local stacks                         | `peyam-v2`, `peyam-v2-dev`                          |

### Consequences

- Good, because local data and the history of the migrations stay as they are
- Bad, because two names exist. `DB_NAME` must stay `peyam` on every server, or the migrations fail
- The app ID can't change any more once the app is in a store. A phone with the old app gets the new one beside it
