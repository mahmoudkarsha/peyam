# Distribution

**Choice, per mobile app.** How the app reaches the phones of its users. Setting: `distribution:` of each `mobile` app in
[`project.yml`](../../project-file.md).

| Option | Choose it when |
|---|---|
| `direct` (default) | You build an APK and send it to your clients. No account, no waiting. Android only |
| [`store`](store.md) | Everybody can find the app on Google Play and in the App Store, or clients use iPhones |

## How it works

A server app has one copy, and you decide when it changes. A mobile app has a copy on every phone, and **its owner** decides. That makes two things
different from everything else in a project:

- **Nobody can take a version back.** A mistake is fixed with a new version, and old versions stay in use for a long time. So the API keeps
  working for them (API-VER).
- **The phone has to trust the next version.** It does that by the [signature](android-signing.md), not by who sent the file.

The stores take care of finding, updating and checking the app. With `direct`, you do that yourself.

## Pages

| Page | What it answers |
|---|---|
| [Signing an Android app](android-signing.md) | What a signing key is, how to create it and keep it, for your own APK and for Google Play |
| Direct | Building the APK and sending it to clients |
| [Store](store.md) | The accounts, what they cost, and the steps to the first release and the next ones |

## DEP-DIST-01 From direct to the store

An app may start with `direct` and go to Google Play later. Its clients keep their app and data only when Google signs with **the key you
already use**. That is chosen once, before the first public release there: see DEP-SIGN-06.

## DEP-APK-02 The application ID is forever

`applicationId` in `android/app/build.gradle.kts`, such as `com.acme.shop`, is the app's real name for Android. Apple calls it the **bundle ID**: use the
same one. Another ID is another app. So choose it before the first version goes out: your domain backwards, then the product. Never `com.example`, which Flutter fills in when you don't say anything.

## DEP-APK-03 Settings are built in

A mobile app has no environment variables. What differs per environment, such as the API's address, goes in at build time from `config/production.json` in the app's folder:

```json
{
  "API_URL": "https://api.example.com",
  "ENVIRONMENT": "production",
  "GLITCHTIP_DSN": "https://<key>@errors.example.com/2"
}
```

The last two are for [error reports](../observability/telemetry/frontend-errors.md) (OBS-FE-06). With `observability: basic`, leave them out. `APP_VERSION` isn't in the file: the build takes it from `pubspec.yaml`.

The build scripts pass it to Flutter (`--dart-define-from-file`), and the app reads it in `lib/app/env.dart` with `String.fromEnvironment('API_URL')`. The file is in git, because
**nothing in an app is secret**: everybody who has it can read what is inside. An API key that costs money or opens data stays on the server.
