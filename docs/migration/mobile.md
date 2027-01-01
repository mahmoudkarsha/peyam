# Migration of mobile

From `apps/mobile` (Flutter, own classes with `ChangeNotifier`) to `apps/mobile` with the guide's `flutter-mvvm`.

## Modules

| Module                              | Old code in `apps/mobile/lib/`              | Lines | New code in `apps/mobile/lib/`                        | Needs         | Tests pass on the old version | Moved, the same tests pass |
| ----------------------------------- | ------------------------------------------- | ----- | ----------------------------------------------------- | ------------- | ----------------------------- | -------------------------- |
| shell, theme, languages, API client | `core`, `app.dart`, `ui/theme`, `ui/common` | 1,900 | `ui/core`, `routing`, `shared`, `data/services`       | –             | [ ]                           | [ ]                        |
| sign in, own account                | `ui/auth_screens`, `state/session`          | 700   | `ui/authentication`, `ui/second_step`, `ui/settings`  | shell         | [ ]                           | [ ]                        |
| conversations                       | `ui/home_screen`, `ui/conversation_screens` | 1,100 | `ui/conversations`, `ui/contacts`                     | sign in       | [ ]                           | [ ]                        |
| messages                            | `ui/chat_screen`, `state/chat`, `ui/media`  | 2,000 | `ui/messages`, `data/repositories/chat`               | conversations | [ ]                           | [ ]                        |
| voice notes                         | `ui/voice`                                  | 1,200 | `ui/voice_notes`                                      | messages      | [ ]                           | [ ]                        |
| calls                               | `ui/call_screen`, `state/calls`             | 2,000 | `ui/calls`, `data/repositories/calls`                 | messages      | [ ]                           | [ ]                        |
| push                                | `push`                                      | 150   | `ui/notifications`, `data/repositories/notifications` | messages      | [ ]                           | [ ]                        |

## Good to know

The iPhone version can't be built or tried on this computer. Sharing the screen of an iPhone doesn't exist in the old app either.

### Calls and notifications

- Built, and tested only with stand-ins for the API, the live connection, WebRTC, LiveKit, Firebase and the phone. The old
  version had only unit tests of its own classes, so no test runs on both and the columns of the table stay empty.
- The list of past calls comes from `GET /v1/past-calls`, in pages of 20, with a filter for the missed ones. The first
  page of all calls is kept on the phone, encrypted like the chats.
- Keeping the screen on and the sensor at the ear are the app's own code (`CallChannel.kt`, `AppDelegate.swift`).
- The server sends notifications through Firebase. They need the files of the owner's Firebase project
  (`apps/mobile/README.md`).
- An iPhone with the app closed shows a call and doesn't ring, as in the old version: ringing needs a VoIP push sent by the
  server to Apple, which the API doesn't send and whose token it doesn't take.
- Never tried on a phone or emulator: every call (sound, picture, speaker, camera switch, screen sharing), the service in
  the background, the ringing over the lock screen, the sensor at the ear, notifications, and everything on iPhone, whose
  code has never been compiled.

### Second step, plans and export

- A second step is set up, switched off and given new recovery codes in the settings. When an organization requires one
  (`SECOND_STEP_REQUIRED`), the app shows only the setup, the other organizations and the way out. The key is copied or
  opened in the authenticator app of the same phone; there is no QR code. Key and codes are held while the screen is open
  and stored nowhere.
- The setup is Better Auth's (`/api/auth/two-factor/*`), like the login: the contract doesn't describe it.
- After a plan has ended every member sees a notice, and what the API refuses is switched off with the reason. The notice
  in the days before is for owners. The app asks again when it comes to the front, when the live connection is new, when
  the settings of the organization change and when the API answers `SUBSCRIPTION_ENDED`.
- A conversation can be exported as JSON, with the same content as in the web app.

### For the next steps

- The login, password and second step calls of `lib/data/services/account_api.dart` are Better Auth routes that the
  contract doesn't list, so they stay by hand.
- The generated client can't send `null`, which removes a value: removing goes through `lib/data/services/merge_patch.dart`.
- Files come from the storage with links of their own. They are fetched without the app's `dio`, which adds the session to
  every request.
- Rights that Android has to ask for come with the feature that needs them: camera and microphone, notifications, full
  screen for a call, and the services that keep a call alive.
- iPhone: texts for camera, microphone and photos in four languages, background modes for calls, push and CallKit.
- Links in emails open the app only when the web app answers `/.well-known/assetlinks.json` and
  `apple-app-site-association`.
- Not there yet: changing the password and leaving an organization in the app (the web app has both), the texts for the
  stores, the key that signs the app, and its fingerprint in `android/signing-fingerprint.txt`.
- Never tried so far: a real phone or emulator, and the iPhone.
