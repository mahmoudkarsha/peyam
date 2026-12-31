# Mobile app architecture

**Architecture:** `flutter-mvvm`. Same value as `project.yml`; the rules are in the guide (DES-ARCH-05a).

## Components

```mermaid
flowchart LR
  ui["ui/ (screens and view models)"] --> repositories["data/repositories"]
  ui --> core["ui/core"]
  repositories --> services["data/services"]
  repositories --> domain["domain/models"]
  services --> sdk["sdk_api (generated)"]
  sdk --> api[("API")]
  services --> api
  services --> store[("secure storage")]
  routing --> ui
```

`data/services/account_api.dart` holds every call that the contract doesn't describe yet.

## Navigation

```mermaid
flowchart TD
  splash --> signIn["sign in"]
  signIn --> secondStep["second step"]
  signIn --> forgot["forgotten password"]
  signIn --> signUp["sign up"]
  signIn --> invite["invitation link"]
  secondStep --> temporary["temporary password"]
  signIn --> chooser["organization chooser (two or more)"]
  signIn --> shell["chats, contacts, calls, settings"]
  chooser --> shell
  shell --> account["account, logins"]
```
