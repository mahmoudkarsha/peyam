# Web architecture

**Architecture:** `feature-layered`. Same value as `project.yml`; rules in
[feature-layered](../../../docs/guide/choices/architecture/feature-layered/index.md).

## Components

```mermaid
C4Component
  title web: components
  Person(user, "User", "Chats and calls")
  Container_Boundary(web, "web") {
    Component(app, "app/", "React Router", "Routes, layouts, providers")
    Component(authentication, "features/authentication", "Feature", "Every way into the app, and who is logged in")
    Component(account, "features/account", "Feature", "The user's own account")
    Component(shell, "features/shell", "Feature", "The menu and the organization")
    Component(chat, "conversations, messages, voice-notes, notifications", "Features", "The chat, and what it says while no page is open")
    Component(calls, "features/calls", "Feature", "Ringing, direct and group calls")
    Component(administration, "administration, plan, recordings", "Features", "What owners and admins decide and see")
    Component(shared, "shared/", "TypeScript", "API door, settings, forms, errors")
    Component(ui, "packages/ui", "shadcn on Base UI", "Components, theme, languages and dates")
  }
  Container(api, "api", "NestJS", "The login and the data")
  Rel(user, app, "Uses", "HTTPS")
  Rel(app, authentication, "Loads pages")
  Rel(app, account, "Loads pages")
  Rel(app, shell, "Shows the menu")
  Rel(app, chat, "Loads pages")
  Rel(app, calls, "Shows a call over every page")
  Rel(app, administration, "Loads pages")
  Rel(account, authentication, "Changes the login through")
  Rel(shell, authentication, "Asks who is logged in")
  Rel(authentication, shared, "Calls the API through")
  Rel(account, shared, "Calls the API through")
  Rel(chat, shared, "Calls the API and the live connection through")
  Rel(calls, shared, "Calls the API and the live connection through")
  Rel(administration, shared, "Calls the API through")
  Rel(shared, api, "Calls, with a cookie", "HTTPS")
```

A feature is a folder in `src/features/`, with `presentation/`, `data/` and `domain/`. It imports another one only through its
`index.ts`.

## Navigation

```mermaid
flowchart TD
  visitor([Visitor]) --> signin[/sign-in/]
  visitor --> invitation[/accept-invitation/]
  signin --> signup[/sign-up, verify-email/]
  signin --> forgot[/forgot-password, reset-password/]
  signin --> twofactor[/two-factor/]
  invitation --> signin
  invitation --> signup
  signin -->|temporary password| own([Choose your own password])
  signin -->|no organization| none[/no-organization/]
  signin --> chats[/chats/]
  twofactor --> chats
  chats --> conversation[/chats/:conversationId/]
  chats --> calls[/calls/]
  chats -->|owner, admin| administration[/administration/]
  chats -->|owner| recordings[/recordings/]
  chats --> account[/account/]
```
