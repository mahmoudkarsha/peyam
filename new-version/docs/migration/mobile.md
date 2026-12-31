# Migration of mobile

From `apps/mobile` (Flutter, own classes with `ChangeNotifier`) to `apps/mobile` with the guide's `flutter-mvvm`.

## Modules

| Module                              | Old code in `apps/mobile/lib/`              | Lines | New code in `apps/mobile/lib/` | Needs         | Tests pass on the old version | Moved, the same tests pass |
| ----------------------------------- | ------------------------------------------- | ----- | ------------------------------ | ------------- | ----------------------------- | -------------------------- |
| shell, theme, languages, API client | `core`, `app.dart`, `ui/theme`, `ui/common` | 1,900 | `app`, `shared`                | –             | [ ]                           | [ ]                        |
| sign in, own account                | `ui/auth_screens`, `state/session`          | 700   | `features/authentication`      | shell         | [ ]                           | [ ]                        |
| conversations                       | `ui/home_screen`, `ui/conversation_screens` | 1,100 | `features/conversations`       | sign in       | [ ]                           | [ ]                        |
| messages                            | `ui/chat_screen`, `state/chat`, `ui/media`  | 2,000 | `features/messages`            | conversations | [ ]                           | [ ]                        |
| voice notes                         | `ui/voice`                                  | 1,200 | `features/voice_notes`         | messages      | [ ]                           | [ ]                        |
| calls                               | `ui/call_screen`, `state/calls`             | 2,000 | `features/calls`               | messages      | [ ]                           | [ ]                        |
| push                                | `push`                                      | 150   | `features/notifications`       | messages      | [ ]                           | [ ]                        |

## Good to know

The iPhone version can't be built or tried on this computer. Sharing the screen of an iPhone doesn't exist in the old app either.
