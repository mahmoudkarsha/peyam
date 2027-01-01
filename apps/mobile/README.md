# mobile

The phone app for chats and calls inside organizations, for Android and iPhone.

## Install

```bash
cd apps/mobile
flutter pub get
```

### Dependencies

- Flutter (stable), a JDK and the Android SDK; for iPhone a Mac with Xcode.
- The generated API client in `packages/sdk-api-dart`, see its README.

## Usage

```bash
flutter run --dart-define-from-file=config/development.json
dart format lib test testing
dart analyze --fatal-infos
flutter test --coverage
flutter build apk --debug --dart-define-from-file=config/development.json
```

A release build signs with the key of `android/key.properties` (never in git; `scripts/create-signing-key.sh`). Before a
build for iPhone, write the launcher name: `tool/ios-name.sh production`.

The structure is [Flutter MVVM](../../docs/guide/choices/architecture/flutter-mvvm/index.md): `lib/ui/<feature>` (screens and
view models), `lib/data` (repositories and services), `lib/domain/models`, `lib/shared`, `lib/routing`. To add a part, copy
`lib/ui/settings` with its view models and tests, and its repository in `lib/data/repositories/account`. Better Auth's own addresses, which the contract
doesn't describe, are in `lib/data/services/account_api.dart`.

## Chats

`lib/data/repositories/chat` is the source of truth. It keeps what was read and what waits to be sent in one encrypted
file per person and organization (`data/services/chat_store.dart`), with the key in the phone's secure storage; files are
in the app's cache. Android backs nothing of the app up (`allowBackup="false"`). All of it is deleted at the logout.

The live connection (`data/services/live_connection.dart`) asks for a ticket of its own for every connection.
`routing/chat_wiring.dart` joins it and the chats to the login and to the app coming to the front.

A tap on a file loads it into that cache and opens it in another app of the phone (`open_filex`). The package asks for
access to photos, videos and music and offers every folder; `AndroidManifest.xml` takes the permissions away again, and
`res/xml/filepaths.xml` offers the chat's cache only. Keep both when the package is updated.

The app asks for the microphone at the first recording or call, and for the camera at the first photo or video call.

## Calls

`lib/data/repositories/calls` holds the own call and those that go on. A direct call uses WebRTC, a call of a group or a
recorded call the media server (LiveKit); the server says which (`data/services/call_media.dart`). On Android a
foreground service keeps the call alive (`CallService.kt`), and `CallChannel.kt` keeps the screen on and switches it off
at the ear. `routing/call_wiring.dart` joins calls and notifications to the login.

The list of past calls comes from the API.

## Notifications

The app runs without them. They come on when the owner adds the files of their own Firebase project; nothing of them is
in git.

1. Create a project in the Firebase console, with an Android app `de.newstarters.talk` and an iOS app with the bundle ID of
   `ios/Runner.xcodeproj`.
2. Put `google-services.json` into `android/app/`.
3. Put `GoogleService-Info.plist` into `ios/Runner/` and add it to the Runner target in Xcode.
4. For iPhone: upload an APNs key to the Firebase project, and in Xcode switch the capability "Push Notifications" on for
   the Runner target.
5. Give the server the service account of the same Firebase project, and set `phonePushEnabled` there.

The app asks the person before it registers the phone, takes the registration back before a logout, and logs nothing of
a notification.

Not there yet: an iPhone that has the app closed shows a call and does not ring. Ringing needs a VoIP push sent by the
server to Apple, which the API doesn't do. `ios/Runner/AppDelegate.swift` is ready to receive it.

## Configuration

Settings are built into the app from `config/<environment>.json` (DEP-APK-03). Nothing in them is secret.

| Setting         | Required | Default                 | Description                                                |
| --------------- | -------- | ----------------------- | ---------------------------------------------------------- |
| `API_URL`       | yes      | `http://10.0.2.2:3000`  | The address of the API                                     |
| `WEB_URL`       | yes      | `http://localhost:5173` | The address of the web app; the links in emails lead there |
| `PLATFORM_NAME` | yes      | `App`                   | What the platform and the launcher icon are called         |
| `ENVIRONMENT`   | no       | empty                   | For the error reports                                      |
| `GLITCHTIP_DSN` | no       | empty                   | Where errors are reported; empty reports nothing           |

The files of Firebase (see [Notifications](#notifications)) are the only other settings.

## Contributing

See the [root README](../../README.md).

## License

UNLICENSED, private code.
