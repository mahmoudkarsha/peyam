# Messenger mobile (Flutter)

Android and iOS app for Messenger members: sign-in, invitations, an org switcher, chats, groups, channels, files, voice notes (hold to record, waveforms), emoji, replies (also by swiping a message), receipts, typing, presence, chat export, voice/video calls (1:1 peer-to-peer WebRTC, group and recorded calls through LiveKit, a native incoming-call screen, screen sharing from Android), profile, and 4 languages (Kurmanji, Arabic RTL, Turkish, English).

Admin consoles stay on the web (`/admin`, `/platform`).

## How it talks to the server

It uses the same API as the web app (`docs/api/openapi.json`, `docs/api/asyncapi.json`):

- **Auth:** Better Auth bearer tokens. `POST /api/auth/sign-in/email` returns `set-auth-token`, and every request sends `Authorization: Bearer <token>`. The token is stored in the Android Keystore or iOS Keychain (`flutter_secure_storage`).
- **Realtime:** Socket.IO at `/socket.io` with `auth: { token }`.
- **Files:** `GET /api/files/:id` with the bearer header (images, audio and video stream with headers).
- **Translations:** the web app's locale files are the single source of truth. After changing `apps/web/src/locales/*.json`, run `node scripts/sync-mobile-locales.mjs`; CI fails if they drift.

## Design

The app follows the web app's shadcn/ui design: the same tokens, font and icons, in Flutter.

- **Tokens:** `lib/ui/theme.dart` holds the web's `apps/web/src/styles/app.css` colours (light and dark), converted from oklch to sRGB, in the `AppColors` theme extension (`AppColors.of(context).primary`, `.muted`, `.bubbleOut`, …). Change a token on the web, change it here too.
- **Font:** Geist (`assets/fonts/Geist-*.ttf`), static instances made from `@fontsource-variable/geist` (latin + latin-ext, so Kurmanji and Turkish letters are covered). Arabic falls back to Noto Sans Arabic.
- **Icons:** Lucide (`lucide_icons_flutter`), the web's icon set.
- **Theme:** system / light / dark, chosen in Profile and stored on the device.

## Voice notes

`lib/ui/voice/` mirrors the web's `features/chat/voice/`:
- **Recording:** hold the mic to record and release to send; slide toward the start edge to cancel; swipe up to lock. A tap records hands-free with pause/resume, a preview, then send or delete. Live level bars and a timer show while recording, and recording stops at 10 minutes. The app records AAC/M4A.
- **Playback:** a waveform you can tap or drag to seek, the elapsed and total time, and 1× / 1.5× / 2× speed. Only one note plays at a time.
- **Decoding (Android):** a stored note is downloaded once. Then `AudioDecoder.kt` (channel `messenger/audio`) decodes it into the waveform, its real length and a seekable WAV copy in the cache. This is what makes browser recordings (WebM/Opus, which have no duration or seek index) show a waveform and seek. On iOS the original file plays, with placeholder bars; iOS cannot play the web's WebM notes.

## Run on your phone (against the local Docker stack)

1. Start the stack on your PC: `docker compose -p messenger -f deploy/docker-compose.prod.yml --env-file deploy/.env.local-test up -d`. It listens on port 8080 for any host.
2. Put the phone on the same network as the PC and allow inbound TCP 8080 in Windows Firewall:
   `New-NetFirewallRule -DisplayName "Messenger dev 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow` (in an admin PowerShell).
3. Enable **Developer options → USB debugging** on the phone, connect it by USB, then:
   ```bash
   cd apps/mobile
   flutter devices          # the phone should be listed
   flutter run              # or: flutter install (installs build/app/outputs/flutter-apk/app-debug.apk)
   ```
4. In the app, enter the server address `http://<PC-IP>:8080`. Debug builds allow plain HTTP; release builds require HTTPS.

You can also pass the server at build time: `flutter build apk --dart-define=SERVER_URL=https://messenger.example.com`.

**Android build requirements:** the app compiles against Android SDK 37 (`permission_handler_android` needs it), using Android Gradle Plugin 9.2.1 and Gradle 9.8. Install the "Android SDK Platform 37" package in the SDK Manager. The first build downloads several hundred MB of Gradle dependencies.

**Emulator against the dev servers:** with `npm run dev:server` on port 3000, run `adb reverse tcp:3000 tcp:3000` (and `tcp:7880` for LiveKit calls), then enter `http://localhost:3000` as the server address.

## Push notifications (Firebase Cloud Messaging)

Push is built in but **off until configured**. The app and server run without Firebase.

1. Create a Firebase project and add an Android app with package `com.messenger.app` (and an iOS app with your bundle id).
2. Put the config files in place:
   - `google-services.json` → `apps/mobile/android/app/` (the Gradle plugin activates automatically)
   - `GoogleService-Info.plist` → `apps/mobile/ios/Runner/` (add it to the Runner target in Xcode)
3. Server: Firebase console → Project settings → Service accounts → *Generate new private key*. Put the JSON (or its base64) in `FCM_SERVICE_ACCOUNT` in `deploy/.env`.

With that in place:
- Members who are offline get message notifications.
- Calls send a high-priority data push. On Android this shows the native full-screen incoming-call UI. When accepted, the app fetches the offer from `GET /api/calls/pending` and answers.
- SFU calls (groups up to 16 members, and every call while the org records calls) ring with type `sfu-call`; answering from the native UI joins through `POST /api/calls/:id/join`. Bigger groups send a normal `call-started` notification that opens the chat (with its "Join" banner).
- When an owner turns call recording on or off, members get a `recording-notice` push; tapping it opens the notice they must acknowledge.
- **iOS:** ringing calls while the app is killed requires Apple PushKit (VoIP push). That needs an APNs VoIP certificate and is a follow-up. Until then, iOS users get a regular notification and the call rings once the app is open.

## Calls

The server picks the media path for every call (`call:start`): peer-to-peer WebRTC for unrecorded 1:1 calls, LiveKit (`livekit_client`) for group calls and recorded calls. The app sends `auth.callProtocol: 2` in the socket handshake so the server knows it can join SFU calls.

- Recorded calls show a "This call is recorded" notice before any media is published, and a Recording badge for the whole call.
- **Screen sharing:** watching works on Android and iOS. Sharing works on Android (MediaProjection, with the `CallService` foreground service of type `mediaProjection`). iOS sharing needs a Broadcast Upload Extension and is not built yet, so the Share button is hidden on iOS.
- **Background:** on Android a foreground service (`phoneCall|microphone|camera|mediaProjection`, see `android/.../CallService.kt`) keeps long calls alive; on iOS the `audio` and `voip` background modes are enabled.
- Recordings themselves are not shown in the app (only the org owner and the platform admin can open them, on the web).

## iOS builds

These need macOS with Xcode:
1. Run `flutter build ios`.
2. Set the bundle id and signing team in Xcode.
3. Set the minimum iOS version to 15 in `ios/Podfile`.

## Tests

```bash
flutter analyze
flutter test                 # unit and widget tests (translations, plural rules, config, call models and path selection, call UI)
```
