# Migration of web

From `apps/web` without its part `platform` to `apps/web`. The look changes to Hevseng's ([plan](plan.md), question 13), what people can do doesn't.

## Modules

| Module                                          | Old code in `apps/web/src/`                          | Lines | New code in `apps/web/src/features/` | Needs          | Tests pass on the old version | Moved, the same tests pass |
| ----------------------------------------------- | ---------------------------------------------------- | ----- | ------------------------------------ | -------------- | ----------------------------- | -------------------------- |
| shell, languages, colours, name of the platform | `app`, `lib`, `components`                           | 3,400 | `shell`, `packages/ui`               | –              | [ ]                           | [ ]                        |
| sign in, forgotten password, invitation         | `features/auth`                                      | 600   | `authentication`                     | shell          | [ ]                           | [ ]                        |
| conversations and contacts                      | `features/chat` (`Sidebar`, `ConversationInfo`, …)   | 1,500 | `conversations`                      | sign in        | [ ]                           | [ ]                        |
| messages, offline store, live connection        | `features/chat`, `stores/chat`, `lib/db`, `realtime` | 2,400 | `messages`, `shared/live`            | conversations  | [ ]                           | [ ]                        |
| voice notes                                     | `features/chat/voice`                                | 1,000 | `voice-notes`                        | messages       | [ ]                           | [ ]                        |
| calls                                           | `features/calls`, `stores/calls`                     | 1,700 | `calls`                              | messages       | [ ]                           | [ ]                        |
| members, invitations, settings, overview        | `features/admin`                                     | 1,400 | `administration`                     | sign in        | [ ]                           | [ ]                        |
| recordings                                      | `features/recordings`                                | 500   | `recordings`                         | administration | [ ]                           | [ ]                        |
| push, installing the app, working offline       | `sw.ts`, `lib/push`                                  | 200   | `notifications`                      | messages       | [ ]                           | [ ]                        |

## Good to know

The boxes of the table stay empty: the browser tests of the old app (`apps/web/e2e/` there) click through its own pages, and the new ones look different, so no test runs on both versions. What the apps ask of the server is in `e2e/same-as-before/`. What people see and can do was compared by reading both versions on 2027-01-01, and each app has tests of its own, and those in `e2e/` with the real containers. Each case of the old browser tests was looked up among them.

Messages that are written without a connection wait in the browser, and go out in the order in which they were written. The history that was read before is there without a connection too.

Contacts are kept by the server: they survive a logout, and are the same on the phone.

Notifications were never tried with a real push service (Google, Mozilla, Apple). Unlike the old version, a click brings an open window to the conversation without loading it anew, and the worker never keeps a page as
a visitor got it.
