# Settings

Who gets in on the whole platform, and the limit for one address.

## Responsibilities

- The page `/settings`: logging in, signing up, and how many requests a minute one address may send.

Not responsible for: the same switches for one customer (customers).

## Public API

| Name               | Kind   | Purpose                  |
| ------------------ | ------ | ------------------------ |
| `loadSettingsPage` | loader | The page, for the router |

## Business rules

1. Switching off is asked first, with what it does to people. Switching on isn't.
2. Super admins get in also while logging in is off.

## Data

Server state: the settings and the limits.

Personal data: None.

## Dependencies

- None.
