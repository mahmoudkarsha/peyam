# Authentication

Who is logged in, and every way into the app.

## Responsibilities

- Signing in with a password and a second step, signing up, confirming the address, forgotten and temporary passwords, the
  invitation to an organization, signing out.
- The guards of the pages, and the account at the foot of the menu.

Not responsible for: changing the own account (account), and which organization is open (shell).

## Public API

| Name                                | Kind       | Purpose                                              |
| ----------------------------------- | ---------- | ---------------------------------------------------- |
| `useUser`, `User`, `Membership`     | hook, type | Who is logged in, with their organizations           |
| `useChangeMe`                       | hook       | Changes the own name or language                     |
| `useLogOut`, `USER_KEY`             | hook, key  | Ending the session; loading the user again           |
| `useFirstPassword`                  | hook       | Whether a temporary password was replaced just now   |
| `authClient`                        | client     | Better Auth, for `data/` of other features           |
| `RequireLogin`, `RequirePermission` | components | The guards of the pages                              |
| `UserMenu`, `ChangePasswordForm`    | components | The account in the menu; the form for a new password |
| `load…Page`                         | loaders    | The pages, for the router                            |

## Business rules

1. A visitor is sent to the login and comes back to the page they wanted; only a path of this app counts.
2. The way to a new account is only shown while the platform allows it, or with an invitation.
3. A forgotten password is answered the same way for an address with and without an account.
4. While the password is a temporary one, only the form for an own one is shown.
5. An invitation is only for the address that it was sent to.
6. After the login, the app takes the language of the account, unless one was chosen in this browser.
7. A page that somebody may not open looks like one that doesn't exist. The API decides what happens.

## Data

Server state: the user (`GET /v1/me`), whether sign-up is open (`GET /v1/registration`), the invitation.

Personal data: the user's name and email, in memory while the page is open.

## Dependencies

- Better Auth for the login, `GET` and `PATCH /v1/me`, `GET /v1/registration`, `packages/authorization` for the permissions.
- The invitation to an organization is read, accepted and used for a sign-up with `/v1/organization-invitations/inspect`,
  `/accept` and `/sign-up`; the token of the link `/invite/<token>` travels in the body.
