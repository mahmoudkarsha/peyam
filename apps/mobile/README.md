# Messenger mobile (Flutter)

Android and iOS app for Messenger members: sign-in, invitations, an org switcher, chats, groups, channels, files, voice notes, replies, receipts, typing, presence, 1:1 voice/video calls (WebRTC with a native incoming-call screen), profile, and 4 languages (Kurmanji, Arabic RTL, Turkish, English).

Admin consoles stay on the web (`/admin`, `/platform`).

## How it talks to the server

It uses the same API as the web app (`docs/api/openapi.json`, `docs/api/asyncapi.json`):

- **Auth:** Better Auth bearer tokens. `POST /api/auth/sign-in/email` returns `set-auth-token`, and every request sends `Authorization: Bearer <token>`. The token is stored in the Android Keystore or iOS Keychain (`flutter_secure_storage`).
- **Realtime:** Socket.IO at `/socket.io` with `auth: { token }`.
- **Files:** `GET /api/files/:id` with the bearer header (images, audio and video stream with headers).
- **Translations:** the web app's locale files are the single source of truth. After changing `apps/web/src/locales/*.json`, run `node scripts/sync-mobile-locales.mjs`; CI fails if they drift.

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
- **iOS:** ringing calls while the app is killed requires Apple PushKit (VoIP push). That needs an APNs VoIP certificate and is a follow-up. Until then, iOS users get a regular notification and the call rings once the app is open.

## iOS builds

These need macOS with Xcode:
1. Run `flutter build ios`.
2. Set the bundle id and signing team in Xcode.
3. Set the minimum iOS version to 15 in `ios/Podfile`.

## Tests

```bash
flutter analyze
flutter test                 # unit tests (translations, plural rules, config)
```
