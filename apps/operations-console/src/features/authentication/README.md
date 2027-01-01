# Authentication

Lets a super admin in, and nobody else.

## Responsibilities

- Signing in with a password and a second step, a forgotten or first password, signing out.
- The guard of all pages, and the reminder to turn the second step on.

Not responsible for: changing the own account (account), and the accounts of other people.

## Public API

| Name                               | Kind        | Purpose                                                   |
| ---------------------------------- | ----------- | --------------------------------------------------------- |
| `useUser`, `User`                  | hook, type  | Who is signed in; `null` for a visitor                    |
| `RequireSuperAdmin`                | component   | The guard of the pages                                    |
| `UserMenu`, `SecondFactorReminder` | components  | The account in the menu, and the reminder above the pages |
| `authClient`, `USER_KEY`           | client, key | Better Auth, for `data/` of other features                |
| `useChangePassword`                | hook        | Changes the own password, with `changePasswordSchema`     |
| `load…Page`                        | loaders     | The pages, for the router                                 |

## Business rules

1. An account that is no super admin is signed out again at once, before any page is shown (OPS-02a).
2. There is no sign-up.
3. A forgotten password is answered the same way for an address with and without an account.
4. After a session that ended on its own, the next login leads back to the page that was open. After signing out, it leads to the start.
5. Only a path of this app counts as the page to go back to.

## Data

Server state: who is signed in.

Personal data: name and email address of the super admin, in memory until they sign out.

## Dependencies

`/api/auth/…` (Better Auth), at this app's own address.
