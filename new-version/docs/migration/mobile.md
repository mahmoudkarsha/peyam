# Migration of mobile

From `apps/mobile` (Flutter, own classes with `ChangeNotifier`) to `apps/mobile` with the guide's `flutter-mvvm`.

## Modules

| Module                              | Old code in `apps/mobile/lib/`              | Lines | New code in `apps/mobile/lib/`                  | Needs         | Tests pass on the old version | Moved, the same tests pass |
| ----------------------------------- | ------------------------------------------- | ----- | ----------------------------------------------- | ------------- | ----------------------------- | -------------------------- |
| shell, theme, languages, API client | `core`, `app.dart`, `ui/theme`, `ui/common` | 1,900 | `ui/core`, `routing`, `shared`, `data/services` | –             | [ ]                           | [ ]                        |
| sign in, own account                | `ui/auth_screens`, `state/session`          | 700   | `features/authentication`                       | shell         | [ ]                           | [ ]                        |
| conversations                       | `ui/home_screen`, `ui/conversation_screens` | 1,100 | `features/conversations`                        | sign in       | [ ]                           | [ ]                        |
| messages                            | `ui/chat_screen`, `state/chat`, `ui/media`  | 2,000 | `features/messages`                             | conversations | [ ]                           | [ ]                        |
| voice notes                         | `ui/voice`                                  | 1,200 | `features/voice_notes`                          | messages      | [ ]                           | [ ]                        |
| calls                               | `ui/call_screen`, `state/calls`             | 2,000 | `features/calls`                                | messages      | [ ]                           | [ ]                        |
| push                                | `push`                                      | 150   | `features/notifications`                        | messages      | [ ]                           | [ ]                        |

## Good to know

The iPhone version can't be built or tried on this computer. Sharing the screen of an iPhone doesn't exist in the old app either.

### Calls and notifications

- Built, and tested only with stand-ins for the API, the live connection, WebRTC, LiveKit, Firebase and the phone. The old
  version had no tests, so the columns of the table stay empty.
- The list of calls is read from the messages of calls that are on the phone, plus the calls that go on: the API has no
  history of calls.
- Keeping the screen on and the sensor at the ear are the app's own code (`CallChannel.kt`, `AppDelegate.swift`).
- Notifications need the files of the owner's Firebase project (`apps/mobile/README.md`). The server does not send any yet.
  The app expects a notification of a message with a title and text for the system to show, and calls as data only, with
  high priority.
- An iPhone with the app closed does not ring: the API takes no VoIP token, and Firebase can't send VoIP pushes.
- Never tried on a phone or emulator: every call (sound, picture, speaker, camera switch, screen sharing), the service in
  the background, the ringing over the lock screen, the sensor at the ear, notifications, and everything on iPhone, whose
  code has never been compiled.

### For the next steps

- The clients were made from the contract before both halves were joined. The next step runs `packages/sdk-api-dart/tool/generate.sh` and `scripts/generate-errors.sh dart` again, writes the texts of the new error codes in all four languages, and moves the calls of `lib/data/services/account_api.dart` to the generated client. Its addresses for invitations are a guess, taken from the old version.
- The generated client can't send `null`, which removes a value: removing goes through `lib/data/services/merge_patch.dart`.
- Files come from the storage with links of their own. They are fetched without the app's `dio`, which adds the session to every request.
- Rights that Android has to ask for come with the feature that needs them: camera and microphone, notifications, full screen for a call, and the services that keep a call alive.
- iPhone: texts for camera, microphone and photos in four languages, background modes for calls, push and CallKit.
- Links in emails open the app only when the web app answers `/.well-known/assetlinks.json` and `apple-app-site-association`.
- Not there yet: the texts for the stores, the key that signs the app, and its fingerprint in `android/signing-fingerprint.txt`.
- Never tried so far: a real phone or emulator, and the iPhone.
