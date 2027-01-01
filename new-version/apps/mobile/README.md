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

The app asks for the microphone at the first recording. The camera and the photo picker are the system's own.

## Configuration

Settings are built into the app from `config/<environment>.json` (DEP-APK-03). Nothing in them is secret.

| Setting | Required | Default | Description |
|---|---|---|---|
| `API_URL` | yes | `http://10.0.2.2:3000` | The address of the API |
| `WEB_URL` | yes | `http://localhost:5173` | The address of the web app; the links in emails lead there |
| `PLATFORM_NAME` | yes | `App` | What the platform and the launcher icon are called |
| `ENVIRONMENT` | no | empty | For the error reports |
| `GLITCHTIP_DSN` | no | empty | Where errors are reported; empty reports nothing |

## Contributing

See the [root README](../../README.md).

## License

UNLICENSED, private code.
