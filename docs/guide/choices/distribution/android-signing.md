# Signing an Android app

Part of [Distribution](index.md). It holds for every Android app, whether you send the APK yourself or publish on Google Play.

## How it works

### The key is a stamp

Android installs only apps that are signed. Signing is like putting a stamp on a parcel: it proves who packed it, and that nobody opened it on the way.

The stamp has two halves:

| Half | Where it is | What it can do |
|---|---|---|
| **Private key** | Only with you, in a file called a **keystore**, protected by a password | Make the signature |
| **Certificate** (public) | Inside every APK | Check the signature. Nobody can make one with it |

The **fingerprint** is a short summary of the certificate, 64 characters long. Two APKs with the same fingerprint were signed with the same key.

### What the phone does with it

At the first install, the phone remembers the certificate. At every update it compares:

```mermaid
flowchart TD
  apk["New APK, same application ID"] --> same{"Same certificate<br/>as the installed app?"}
  same -->|yes| newer{"Build number<br/>not lower?"}
  same -->|no| refused["Refused"]
  newer -->|yes| ok["Updated. The data stays"]
  newer -->|no| refused
```

So the key protects your clients: somebody can copy your logo and your application ID, but can't replace your app on a phone.

It also ties your hands. **Without that key there are no more updates.** Every client has to uninstall the app, loses the data that is only on the phone,
and installs a new one. Nobody can make the same key again, and
[Google can't get it back for you](https://developer.android.com/studio/publish/app-signing) either.

### Direct and Google Play: who has the key?

This is the whole difference between the two ways:

```mermaid
flowchart LR
  subgraph direct ["You send the APK"]
    a1["You sign with<br/>the app's key"] --> p1["Phone"]
  end
  subgraph play ["Google Play"]
    a2["You sign with<br/>the upload key"] --> g["Google checks it, and signs<br/>with the app signing key"] --> p2["Phone"]
  end
```

| | You send the APK | Google Play |
|---|---|---|
| What you build | An **APK**: the file that phones install | An **AAB** (app bundle): Google makes a small APK from it for each kind of phone. Required for new apps |
| The key that phones check | Yours, on your computer | The **app signing key**. Google keeps it, and you can't download it |
| The key on your computer | The same one | The **upload key**. It only proves to Google that the file is from you |
| When you lose your key | **No more updates**, ever | You ask for [a new upload key](https://support.google.com/googleplay/android-developer/answer/9842756). Users notice nothing |
| When somebody steals it | They can make updates that phones accept | They also need your Google account. You replace the upload key |

### The trap: the debug key

Android's tools create a **debug key** on every computer, so that you can try an app without thinking about any of this. A new Flutter project uses it
**for the release build too**. Everything seems to work, until you build on another computer. That one has another debug key, and every phone refuses
the update.

## DEP-SIGN-01 One key per app, from the first APK

Every app has its own release key, made before the first APK leaves your computer. An app never goes out with the debug key.

## DEP-SIGN-02 Create it with the script

```bash
scripts/create-signing-key.sh
```

It runs Java's `keytool`, and makes an RSA key of 4096 bits that is valid for 27 years, with a long random password. Google asks for
[25 years or more](https://developer.android.com/studio/publish/app-signing). Three files are the result:

| File | In git | What it is |
|---|---|---|
| `~/.android-signing/shop-mobile.keystore` | **Never.** It isn't even in the repo's folder | The key |
| `apps/mobile/android/key.properties` | **Never** | Where the keystore is, and its password |
| `apps/mobile/android/signing-fingerprint.txt` | Yes | The fingerprint, so that everybody can recognize the right key. It isn't secret |

The script never replaces a key. When the app has one already, it stops.

## DEP-SIGN-03 The backup is made the same day

- **DEP-SIGN-03a** The keystore **and** `key.properties` are in a password manager, or in another safe place that isn't this computer. One without the other is
  worth nothing.
- **DEP-SIGN-03b** `docs/runbooks/` or `infra/README.md` says where the backup is, and who can open it.
- **DEP-SIGN-03c** On another computer, get both files from the backup, and correct `storeFile` in `key.properties`. On Windows, write the path with
  `/`: `C:/Users/you/.android-signing/shop-mobile.keystore`.

**Do you already have a key?** Then keep it. Write `key.properties` yourself, and run the script once. It takes over that key and writes its fingerprint:

```properties
storeFile=C:/Users/you/keys/old-app.jks
storePassword=…
keyAlias=upload
keyPassword=…
```

**Did clients already get an APK with the debug key?** Then that key is the one their phones know. It is `~/.android/debug.keystore` on the computer that built the APK, with
the password `android` and the alias `androiddebugkey`. Everybody knows that password, but the key itself is different on every computer. Either copy
that file and keep using it as the app's key, or ask the clients to install the app again while there are still few of them.

## DEP-SIGN-04 Gradle signs with this key

In `android/app/build.gradle.kts`, as in [Flutter's guide](https://docs.flutter.dev/deployment/android#sign-the-app). At the top:

```kotlin
import java.util.Properties

val keystoreProperties = Properties().apply {
    val file = rootProject.file("key.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
```

Inside `android { … }`, in place of the `buildTypes` that Flutter wrote:

```kotlin
    signingConfigs {
        create("release") {
            storeFile = keystoreProperties.getProperty("storeFile")?.let { file(it) }
            storePassword = keystoreProperties.getProperty("storePassword")
            keyAlias = keystoreProperties.getProperty("keyAlias")
            keyPassword = keystoreProperties.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
        }
    }
```

On a computer without the key, a release build now stops. That is what we want: it would be an APK that no client can use. `flutter run`
still works there, because it makes a debug build.

## DEP-SIGN-05 Look before you send

`build-apk.sh` and `build-aab.sh` compare the fingerprint in the finished file with `signing-fingerprint.txt`, and refuse to give you a file with another one. By
hand, for an APK:

```bash
apksigner verify --print-certs app-release.apk
```

Services such as Google sign-in and Google Maps ask for the fingerprint too. They need the one that phones see: yours with `direct`, and with
Google Play the one of the app signing key, which the Play Console shows.

## DEP-SIGN-06 With Google Play

The project's side is the same: the same script, the same `key.properties`, the same Gradle file. The build makes an AAB instead of an APK:

```bash
scripts/build-aab.sh    # with distribution: store
```

What differs is the choice in the Play Console, under **App signing**, when you create the first release:

| Your app | Choose | Your key becomes |
|---|---|---|
| Is new, nobody has it yet | The key that Google makes. This is the default | The upload key |
| Was already sent to clients as an APK | **Change app signing key**, and upload yours with Google's PEPK tool | The app signing key, also with Google |

- **DEP-SIGN-06a** This can be changed only until the app's
  [first open testing or production release](https://support.google.com/googleplay/android-developer/answer/9842756). After that, the clients who have your APK could never
  update to the version on Play.
- **DEP-SIGN-06b** In the second case, make a separate upload key afterwards. Your computer then no longer has to hold the key that phones check.
- **DEP-SIGN-06c** An app that is on Play and is also sent directly needs the same key in both places. With a key that Google made, download the signed APK from the
  Play Console (**App bundle explorer**) and send that one.

## Enforcement

`guide check` fails when:

- the app has no `signing-fingerprint.txt`, or its release build still uses the debug key;
- the application ID starts with `com.example` (DEP-APK-02);
- git can see `key.properties` or a keystore (SEC-SECRET-02).

It looks at apps that have an `android/` folder, and not at prototypes.
