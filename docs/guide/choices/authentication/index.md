# Authentication

**Choice, per project.** Who checks that users are who they say they are. Setting: `authentication:` in
[`project.yml`](../../project-file.md). Default: `none`. What a user may *do* is [authorization](../authorization/index.md), a separate question
([STYLE-NAME-10](../../rules/naming/naming.md)).

## How it works

### Logging in once, being recognised every time

HTTP has no memory: each request arrives as if it were the first. So a login has two parts:

1. **Logging in.** The user proves who they are, with a password or through Google. The backend writes a **session** in the
   database: "this is Sara, until 31 December". The browser gets a long random number that belongs to it.
2. **Being recognised.** The browser sends that number with every request. The backend looks up the session and knows it's Sara.

Because the session is in our database, we can end it. After a logout, or when an account is closed, the next request is refused.

### Session or token

There is a second way to recognise someone: a **signed token** (JWT). It says "this is Sara, until 14:15", with a signature that
only the login can make. Any backend can check it without asking anybody, also one in Python or Java. The price is that nobody can
take it back: it works until its time is up.

So each one gets the job it is good at:

| | Session | Signed token |
|---|---|---|
| Lives | Days | 15 minutes |
| Can be ended at once | Yes | No |
| Who has it | The browser or the phone | Only our own backends |

### The three options

| `authentication:` | Where login lives | Choose it when |
|---|---|---|
| `none` | Nowhere | Nobody logs in |
| [`in-backend`](in-backend.md) | Inside the backend | One backend, in NestJS or Spring Boot |
| `service` | In an app of its own, `apps/authentication` | Several backends, or one in FastAPI |

When unsure, take `in-backend`. Moving to `service` later is possible: the tables and the code move to the new app, and the users
keep their passwords.

## AUTHN-01 The project declares it

- **AUTHN-01a** `project.yml` says which option the project uses. A project with user accounts never has `none`.
- **AUTHN-01b** Another way, such as Keycloak or a paid service, needs an ADR that names AUTHN-01. The rules on this page hold for
  it too.

## AUTHN-02 A library does it, never our own code

| Stack | Library |
|---|---|
| NestJS | [Better Auth](https://www.better-auth.com/) |
| Spring Boot | [Spring Security](https://spring.io/projects/spring-security) with Spring Session |
| FastAPI | None of its own: it checks the token of the login service (service) |

- **AUTHN-02a** We never write code that hashes a password, creates a session or signs a token. Mistakes there are invisible: everything
  seems to work.
- **AUTHN-02b** The library is used in one place, `shared/authentication/`. The rest of the code knows only the current user. In a React app, that place is
  the feature `authentication`: [logging in with React](../stack/react/login.md).

## AUTHN-03 Closed unless marked open

- **AUTHN-03a** Every endpoint needs a login. One that doesn't is marked as public in the code, so a forgotten mark closes an
  endpoint instead of opening it.
- **AUTHN-03b** An integration test calls every endpoint of the OpenAPI spec without a login and compares the ones that answer
  with a list of public endpoints. A new public endpoint then always shows up in review.

## AUTHN-04 Every backend checks for itself

A backend never believes a user ID or a role in a header because "the gateway checked it". Anything that reaches the backend
directly, such as another container or a wrong route, could send the same header. It checks the session or the token's
signature, on every request.

## AUTHN-05 Where the login is kept

| App | Keeps | Sends |
|---|---|---|
| Web | A cookie that JavaScript can't read ([SEC-HTTP-05](../../rules/security/http.md)) | By itself |
| Phone | The session token, in the phone's secure storage (`flutter_secure_storage`) | In the `Authorization` header |

- **AUTHN-05a** Never in `localStorage` or `sessionStorage`: every script on the page can read those.
- **AUTHN-05b** Never in an address. Addresses end up in logs, in the browser's history and in the next site's statistics.
- **AUTHN-05c** With a cookie, the browser also sends it when *another* website starts the request. Changes are therefore accepted only
  from our own web app ([SEC-HTTP-06](../../rules/security/http.md)). The options' pages have the code.

## AUTHN-06 Sessions can be ended

- **AUTHN-06a** Sessions are rows in the database, or in Valkey. A logout deletes the row on the server, and doesn't only forget the cookie.
- **AUTHN-06b** A new password after "forgot password" ends all sessions of the user. Closing an account does too.
- **AUTHN-06c** A signed token lives at most 15 minutes, and is never given to a browser or phone to keep.

## AUTHN-07 What a refusal says

- **AUTHN-07a** Without a valid login: `401` with `UNAUTHENTICATED`. Logged in but not allowed: `403` with `FORBIDDEN`
  ([DES-ERR-03](../../rules/design/error-handling.md)).
- **AUTHN-07b** When the login itself is broken, such as a lost database, the answer is `5xx`, never `401`. Otherwise every app logs
  its user out because of a short failure.
- **AUTHN-07c** Logging in with a wrong password and with an unknown address give the same answer. "Forgot password" always says "if
  this address has an account, we sent a link".
- **AUTHN-07d** Logging in, signing up and resetting a password have a rate limit ([SEC-HTTP-07](../../rules/security/http.md)).

## AUTHN-08 Passwords

- **AUTHN-08a** At least 12 characters. No rules about capitals or symbols, and no forced change every few months: both lead to weaker
  passwords.
- **AUTHN-08b** Password managers and pasting work in every login form (`autocomplete="current-password"` and `"new-password"`).
- **AUTHN-08c** An email address counts as the user's only after they clicked the link sent to it.

## AUTHN-09 The tables belong to the library

- **AUTHN-09a** `users`, `sessions`, `accounts` and `verifications` are changed only through the library. Other tables refer to
  `users.id`.
- **AUTHN-09b** What the project itself wants to know about a person, such as a language or a photo, is in the `users` feature with its own table.
- **AUTHN-09c** The tables have our names and types ([DATA-NAME](../../rules/data/naming.md)), and are made by a normal migration, never
  by the library at start-up ([migrations](../../rules/migrations/index.md)).
- **AUTHN-09d** They hold personal data, so they are in `docs/personal-data.md` ([SEC-PII-01](../../rules/security/personal-data.md)).

## Enforcement

| Check | Where |
|---|---|
| `service` has an app `apps/authentication`, and the other options don't | `guide check` (AUTHN-SVC-01) |
| No endpoint is open by accident | Integration test (AUTHN-03b) |
| API keys open only the public endpoints | Integration test ([AUTHN-KEY](api-keys.md)) |
| The rest | Review |
