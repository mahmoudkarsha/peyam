# Distribution: store

Part of [Distribution](index.md). The option `store`: the app is on Google Play, in the App Store, or in both. For Android, first read
[signing](android-signing.md).

The fees, numbers and dates on this page belong to Google and Apple, and they change. *Read on 24 December 2026.* Look at the linked page before you plan with one.

## How it works

You don't send the app to users. You send it to a store, the store checks it, and phones get it from there:

```mermaid
flowchart LR
  build["Build of the<br/>release tag"] --> test["Test track<br/>(your own phones)"] --> review["Review by<br/>the store"] --> some["A part of<br/>the users"] --> all["Everybody"]
```

Three things are different from a server app:

- **Somebody else says yes.** A review takes time and can end with a no. So a release has no exact hour, and the server must be ready before the app is.
- **What you tested is what users get.** The same file moves from the test track to the users. It isn't built again.
- **The store wants to know what your app does with data.** Most of the work for the first release is forms, not code.

### Google and Apple next to each other

| | Google Play | App Store |
|---|---|---|
| Account | [25 dollars, once](https://support.google.com/googleplay/android-developer/answer/6112435) | [99 dollars, every year](https://developer.apple.com/programs/enroll/) |
| Computer | Any | **A Mac** with Xcode |
| You upload | An AAB | An IPA |
| Who signs for the phones | Google, with the app signing key (DEP-SIGN-06) | Apple |
| Your key is lost | Ask for a new upload key | Make a new certificate. Apps in the store [keep working](https://developer.apple.com/support/certificates/) while the membership is valid |
| Testing on your own phones | Internal test, up to 100 people | TestFlight, up to 100 people of your team |
| Testing with others | Closed test | TestFlight, up to 10,000 people, after a first review |
| Review | No time is promised for normal updates | [90% within 48 hours](https://developer.apple.com/distribute/app-review/) |
| A part of the users first | You choose the percentage | Seven days, from 1% to 100% |

## DEP-STORE-01 Choose the account carefully

The account's name is what users see as the maker of the app.

| | In your own name | As a company |
|---|---|---|
| Needed | Your identity, and for Apple two-factor authentication | Also a [D-U-N-S number](https://support.google.com/googleplay/android-developer/answer/13628312). It is free, but can take 30 days |
| Google shows | Your legal name, country and developer email. Your **full address** when the app earns money | The company's legal name, address, email and phone |
| Google asks before the first release | A closed test with [12 testers for 14 days without a break](https://support.google.com/googleplay/android-developer/answer/14151465), then a review of up to a week or longer | That page names only personal accounts |

- **DEP-STORE-01a** An app made for a client SHOULD be in **the client's own account**, with you invited to it. Then the client owns the app, the reviews and
  the users, also when you stop working together.
- **DEP-STORE-01b** The account belongs to an address that the owner keeps, with two-factor authentication. Its recovery codes are in the password manager.
- **DEP-STORE-01c** Begin at least a month before the release date. The D-U-N-S number and the 14 days of testing can't be made shorter with money or work.

## DEP-STORE-02 What the stores ask for

Prepare this before the first upload. Both stores ask for nearly the same:

| What | Notes |
|---|---|
| Name, descriptions, icon, screenshots | Google: name 30 characters, short description 80, full description 4,000, and two to eight phone screenshots |
| **Privacy policy** | A public page without login. Google wants the link inside the app too |
| **What data the app collects** | Google calls it *Data safety*, Apple *App Privacy*. Take the answers from `docs/personal-data.md` ([personal data](../../rules/security/personal-data.md)), and count the packages you use, such as crash reports |
| **An account for the reviewer** | When the app has a login: a working user and password, with sample data, on the production server |
| **Deleting an account** | When users can create one, they must be able to [delete it in the app](https://support.google.com/googleplay/android-developer/answer/13327111). Google also wants a web page for it. The server side is SEC-PII-05 |
| Age group, content rating, ads | Questions to answer in the store |

- **DEP-STORE-02a** The texts and pictures are in git, in `store/` in the app's folder. So a change to them is reviewed like code.

## DEP-STORE-03 The first release on Google Play

1. Create the account, and wait until your identity is checked.
2. Create the app in the Play Console, with the application ID of DEP-APK-02.
3. **App signing: did clients already get an APK?** Then upload your key now, before anything else (DEP-SIGN-06).
4. Build the file: `scripts/create-signing-key.sh` once, then `scripts/build-aab.sh`.
5. Upload `dist/shop-mobile-1.5.0.aab` to **Internal testing**, and install it from there on your own phone.
6. Fill in the store listing and the forms (DEP-STORE-02).
7. With a personal account: run the closed test, then ask for access to production.
8. Move the tested release to **Production**.

New apps and updates have to be made [for Android 16 (API level 36)](https://support.google.com/googleplay/android-developer/answer/11926878) or later. Google raises this
number regularly, and a new Flutter version usually brings the right one. Another reason to keep Flutter up to date.

## DEP-STORE-04 The first release in the App Store

This part needs a Mac. The steps are those of [Flutter's guide](https://docs.flutter.dev/deployment/ios).

1. Join the Apple Developer Program.
2. Register the bundle ID, and create the app in App Store Connect.
3. Open `ios/Runner.xcworkspace` in Xcode, and choose your team under **Signing & Capabilities**. Leave automatic signing on: Xcode then takes care of the certificates.
4. Build the file from the release tag:

   ```bash
   flutter build ipa --release --dart-define-from-file=config/production.json --dart-define=APP_VERSION=1.5.0
   ```

   `APP_VERSION` is the version in `pubspec.yaml`, without the `+` and what follows. The scripts for Android add it by themselves.

5. Upload `build/ios/ipa/*.ipa` with Apple's app **Transporter**.
6. Install it from **TestFlight** on your own iPhone.
7. Fill in the page of the app and the forms (DEP-STORE-02), and send it to review.

Apple accepts only apps built with [Xcode 26 or later](https://developer.apple.com/news/upcoming-requirements/).

**An app that is only for your clients** can be [unlisted](https://developer.apple.com/support/unlisted-app-distribution/): nobody finds it by searching, and clients get a link. Everybody with
the link can install it, so the app still needs a login. TestFlight is not a way around this: a build there stops after 90 days.

## DEP-STORE-05 Every release after that

1. Make the release as always ([making a release](../../rules/releases/making-a-release.md)), and deploy the server first.
2. Build from the release tag, and upload to the test track.
3. Try it on a real phone, as an **update** over the version that users have now.
4. Move the same file on to the users.

- **DEP-STORE-05a** Every upload needs its own build number, also when nobody ever saw the version before. The number comes from the version (REL-VER-05b). So a mistake
  found in the test track gets a new version: `1.5.1`. Gaps in the numbers are normal.
- **DEP-STORE-05b** An update goes to a part of the users first: on Google Play 10%, then more by hand, because Google doesn't raise it by itself. In the App Store, turn on the
  **phased release**. Look at the crash reports before each step. The very first release goes to everybody.
- **DEP-STORE-05c** The server keeps working with the version before, because the review and the phased release take days and some people never update (API-VER).

## DEP-STORE-06 When a version is bad

1. **Stop it.** On Google Play, halt the rollout. In the App Store, pause the phased release: that is possible for 30 days in total.
2. **Repair it with a higher version.** Phones that already have the bad version get nothing else. On Google Play, a halted version is replaced
   [by the one before](https://support.google.com/googleplay/android-developer/answer/16285429), but only for people who don't have the bad one yet.
3. Can the server repair it, for example by switching a feature off? That is faster than any review.

## Enforcement

`guide check` looks at the Android key and the application ID ([signing](android-signing.md#enforcement)). `build-aab.sh` looks at the key in the finished file. The stores
check the rest, and nothing here checks the iOS project.
