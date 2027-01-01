# Mobile app architecture

**Architecture:** `flutter-mvvm`. Same value as `project.yml`; the rules are in the guide (DES-ARCH-05a).

## Components

```mermaid
C4Component
  title Components of the phone app
  Container_Boundary(app, "mobile") {
    Component(routing, "routing/", "go_router", "Which screen an address opens, and who may see it")
    Component(ui, "ui/", "Widgets and view models", "One folder for each feature, and ui/core for the look")
    Component(repositories, "data/repositories/", "Dart", "What the app knows: chats, calls, files, the login")
    Component(services, "data/services/", "Dart", "The API, the live connection, files, notifications, and the phone itself")
    Component(domain, "domain/models/", "Dart", "What a chat, a message and a call are")
    Component(sdk, "sdk_api", "Generated from the contract", "The requests and answers of the API")
  }
  System_Ext(store, "Secure storage of the phone", "The login")
  Container_Ext(api, "API", "NestJS", "REST and the live connection")
  System_Ext(media, "LiveKit", "Group calls and recorded calls")
  Rel(routing, ui, "Opens")
  Rel(ui, repositories, "Reads and changes")
  Rel(repositories, domain, "Gives")
  Rel(repositories, services, "Uses")
  Rel(services, sdk, "Asks through")
  Rel(services, store, "Keeps the login in")
  Rel(sdk, api, "HTTPS")
  Rel(services, api, "WebSocket")
  Rel(services, media, "Sound and picture")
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
