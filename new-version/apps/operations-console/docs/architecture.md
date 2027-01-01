# Operations console architecture

**Architecture:** `feature-layered`. Same value as `project.yml`; rules in
[feature-layered](../../../docs/guide/choices/architecture/feature-layered/index.md).

## Components

```mermaid
C4Component
  title operations-console: components
  Person(admin, "Super admin", "Runs the platform")
  Container_Boundary(console, "operations-console") {
    Component(app, "app/", "React Router", "Routes, layouts, providers")
    Component(authentication, "features/authentication", "Feature", "The login, for super admins only")
    Component(account, "features/account", "Feature", "The own second step, password, language and theme")
    Component(shell, "features/shell", "Feature", "The menu and the start page")
    Component(shared, "shared/", "TypeScript", "API door, settings, forms, errors")
    Component(ui, "packages/ui", "shadcn on Base UI", "Components, theme, languages and dates")
  }
  Container(api, "api", "NestJS", "The login, and /v1/operations")
  Rel(admin, app, "Uses", "HTTPS")
  Rel(app, authentication, "Loads pages")
  Rel(app, account, "Loads pages")
  Rel(app, shell, "Shows the menu")
  Rel(account, authentication, "Changes the login through")
  Rel(authentication, shared, "Calls the API through")
  Rel(account, shared, "Calls the API through")
  Rel(shared, api, "Calls, with a cookie", "HTTPS")
```

A feature is a folder in `src/features/`, with `presentation/`, `data/` and `domain/`. It imports another one only through its
`index.ts`.

## Navigation

```mermaid
flowchart TD
  visitor([Visitor]) --> signin[/sign-in/]
  signin --> forgot[/forgot-password, set-password/]
  signin --> twofactor[/two-factor/]
  signin -->|not a super admin| denied([No access, signed out])
  twofactor --> start[/]
  signin -->|no second step yet| start
  start --> account[/account/]
```
