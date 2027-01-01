# React: logging in

For a web app whose users log in with [Better Auth](../../authentication/index.md) (`authentication: in-backend` or `service`). Goes with [pages](pages.md) and
[forms](forms.md). What the backend does is on [its own page](../../authentication/in-backend.md).

## How it works

The login is a **cookie** that JavaScript can't read ([AUTHN-05](../../authentication/index.md)). So the web app can't look whether somebody is logged in. It
asks the backend, "who am I?", and keeps the answer like all other data from the API: in TanStack Query, under the key `user`.

```mermaid
flowchart LR
  router["Router: RequireLogin"] --> useUser
  menu["UserMenu"] --> useUser
  form["LoginForm"] --> useLogIn
  useUser["useUser()"] --> client["authClient<br/>(Better Auth)"]
  useLogIn["useLogIn()"] --> client
  client --> fetch["apiFetch"] --> api["Backend: /api/auth/"]
```

| The answer | What the user sees |
|---|---|
| Not there yet | `LoadingView` |
| A user, with their permissions | The page |
| `null`: nobody is logged in | The login, which leads back to the page afterwards |
| An error | "Try again". A short failure of the backend logs nobody out ([AUTHN-07b](../../authentication/index.md)) |

Everything about it is one feature, `features/authentication/`. Copy the folder [`templates/authentication/`](templates/authentication/index.ts) there, and
write its `README.md` ([DOC-FEAT-01](../../../rules/documentation/feature-docs.md)):

```
src/features/authentication/
├── index.ts                            # what others may use: useUser, RequireLogin, UserMenu, the pages
├── data/
│   ├── auth-client.ts                  # Better Auth's client. Only this folder imports it
│   ├── authentication-queries.ts       # useUser, useLogIn, useSignUp, useLogOut, …
│   └── authentication-schemas.ts       # what the forms check
├── domain/
│   ├── user.ts                         # the user as the app knows them
│   └── next-page.ts                    # where to go after the login, with its test
└── presentation/
    ├── login-page.tsx, login-form.tsx
    ├── sign-up-page.tsx, sign-up-form.tsx
    ├── forgot-password-page.tsx, forgot-password-form.tsx
    ├── set-password-page.tsx, set-password-form.tsx
    ├── require-login.tsx               # around the pages for users
    └── user-menu.tsx                   # the name, and "Log out"
```

## REACT-LOGIN-01 One client, in `data/`

Better Auth brings its own client for the browser, because its addresses under `/api/auth/` aren't in our contract. It is made in
[`auth-client.ts`](templates/authentication/data/auth-client.ts):

- **REACT-LOGIN-01a** Only `data/` of this feature imports `better-auth`. Pages and other features use the hooks.
- **REACT-LOGIN-01b** Its requests go through [`apiFetch`](templates/http/api-fetch.ts) (`customFetchImpl`), so the address, the cookie and the errors are the
  same as for every other call. This client is the only one that isn't generated ([API-GEN-05b](../../../rules/api/generated-clients.md)).
- **REACT-LOGIN-01c** `throw: true` makes a call return its data or throw, as TanStack Query wants it.
- **REACT-LOGIN-01d** `disableDefaultFetchPlugins: true` stays. Without it, the client loads the whole app again after every login that has a `callbackURL`,
  and forgets which page the user wanted. Logging in through Google needs that jump: there, go to the `url` of the answer yourself.
- **REACT-LOGIN-01e** Better Auth's own `useSession` isn't used. It keeps a second copy of the user, which nobody clears.

## REACT-LOGIN-02 The user and what they may do

`useUser()` gives `{ id, name, permissions }`. The permissions come from the roles, with the same file as in the backend: the package `packages/authorization`
([AUTHZ-ROLE-01a](../../authorization/roles.md)). `@shop/authorization` in the templates is its name: put your own there.

```tsx
const { data: user } = useUser();
const mayAdd = user?.permissions.includes("product:create") ?? false;
```

- **REACT-LOGIN-02a** The app asks for permissions, never for roles. A name that doesn't exist doesn't compile.
- **REACT-LOGIN-02b** This only decides what is **shown**. The API checks every call ([REACT-PAGE-02d](pages.md)).
- **REACT-LOGIN-02c** Without roles (`authorization: none`), remove `permissions`, `needs` and the plugin `inferAdditionalFields`.

Pages that need a login are the children of `RequireLogin` in the router. With `needs`, a user without this permission sees "There is nothing here":

```tsx
{
  Component: RequireLogin,
  children: [
    { path: "orders", lazy: loadOrdersPage },
    {
      element: <RequireLogin needs="product:create" />,
      children: [{ path: "products/new", lazy: loadNewProductPage }],
    },
  ],
}
```

- **REACT-LOGIN-02d** The wanted page is in the address, `/login?next=/orders`. Only a path of our own app counts (`nextPage()`). Otherwise a link such as
  `/login?next=https://…` could lead a user to a copy of our login.

## REACT-LOGIN-03 The forms are normal forms

They use `submitForm` like all others ([REACT-FORM-01](forms.md)). The backend gives Better Auth's refusals the form of our own (`inOurForm`,
[AUTHN-IN-02](../../authentication/in-backend.md)), so they arrive as an `ApiError`, with `retryAfter` when there were too many tries.

- **REACT-LOGIN-03a** The codes are Better Auth's own, such as `INVALID_EMAIL_OR_PASSWORD`. Each one that a user can cause has a text under `errors` in the
  [translations](translations.md). Any other shows "Something went wrong".
- **REACT-LOGIN-03b** They aren't in the generated `ErrorCode`. Forms don't notice, because they only pass codes on. Code that has to compare one takes it as
  text first: `const code: string = error.code`.
- **REACT-LOGIN-03c** The limits of a new account are typed by hand in `authentication-schemas.ts`, because no contract has them. They are the same as in
  `auth.ts` (`minPasswordLength`). If they differ one day, the backend's `PASSWORD_TOO_SHORT` is still shown at the field.
- **REACT-LOGIN-03d** The login doesn't check how long the password is. An old one may be shorter than today's rule.

## REACT-LOGIN-04 The link in the email

A new account works after its owner opened the link in the email ([AUTHN-08c](../../authentication/index.md)). The link leads to the **backend**, which
confirms the address, logs the user in and sends them on to the `callbackURL`:

```
email ──> api.example.com/api/auth/verify-email?token=… ──> app.example.com/login ──> the start page
                                                                    └── ?error=TOKEN_EXPIRED: "Log in, and we send you a new one"
```

- **REACT-LOGIN-04a** `callbackURL` is a whole address, `${window.location.origin}/login`. A path alone would lead to the backend. The backend accepts only
  addresses of `trustedOrigins`.
- **REACT-LOGIN-04b** The login sends it too, because logging in without a confirmed address sends a new email.
- **REACT-LOGIN-04c** The login page is the target of the links. It sends on whoever is logged in, and says when a link was too old.

- **REACT-LOGIN-04d** `/set-password` is where every link for a password leads: a forgotten one, an invitation, and the
  [first administrator](../../authorization/first-administrator.md). Its address has a `token` that works once. Without one, or with a used one, the page
  offers a new link.
- **REACT-LOGIN-04e** `/forgot-password` says "If … has an account, we sent a link to it", also when there is none. Otherwise anybody could find out who has one.

## REACT-LOGIN-05 Logging out forgets everything

- **REACT-LOGIN-05a** `useLogOut` removes **all** cached data, not only the user. Otherwise the next person at this computer sees the orders of the one before.
- **REACT-LOGIN-05b** A session can also end on the server. The app asks again who the user is when somebody comes back to the tab after more than a minute,
  and then shows the login.
- **REACT-LOGIN-05c** Data of a user is never written to `localStorage`, where a logout would leave it.

## What the tests cover

Logging in leads back to the wanted page; a wrong password and too many tries are shown, and the email stays in its field; a page with `needs` for a user who
has the permission and one who hasn't; a forgotten password, and a link that was used already; after logging out, nothing of the user is left. The API's answers come from MSW
([TEST-TOOL-03](../../../rules/testing/tools.md)).

*Checked (2026-12-25) with Better Auth 1.7.32, React 19.3, React Router 8.5 and TanStack Query 5.108. In Chromium, against the real Better Auth in memory:
signing up, no login before the address is confirmed, a wrong password, the link in the email and a broken one, logging out, logging in without a second start
of the app, a session that ended on the server, and too many tries. The addresses for a
forgotten password were tried against it without a browser. With a fake API: the rest of this page. Not checked: `authentication: service`, Google, and two
tabs with different users.*
