# Settings

The own account and how the app looks and speaks.

## Responsibilities

- Name and bio; the handle is shown
- Where the person is signed in
- The way to the second step (`ui/second_step`)
- Language, theme, sign-out

Not responsible for:

- The picture: later

## Public API

| Name                                              | Kind    | Purpose            |
| ------------------------------------------------- | ------- | ------------------ |
| `SettingsScreen`, `AccountScreen`, `LoginsScreen` | screens | Used by the router |

## Business rules

1. An organization switcher shows only for people in two or more.
2. The handle is changed by the organization, not here.
3. Language and theme are kept on the phone.
4. The switch for notifications shows only where the app and the server have them.
5. While the organization is read-only, name and bio can still be changed and the picture removed, but not replaced.

## Data

The profile and the logins, loaded when their screen opens.

Personal data: Name, email, handle, bio and the logins, in memory only (SEC-PII-02).

## Dependencies

`data/repositories/account`, `session` and `notifications`.
