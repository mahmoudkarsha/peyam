# Second step

The code of an authenticator app at the sign-in: switching it on and off, and the setup that an organization can ask for.
Typing the code at the sign-in belongs to `authentication`.

## Responsibilities

- The screen that `SECOND_STEP_REQUIRED` leads to
- The settings: on, off, new recovery codes

## Public API

| Name                       | Kind   | Purpose                                        |
| -------------------------- | ------ | ---------------------------------------------- |
| `SecondStepSetupScreen`    | screen | Nothing else can be used until it is set up    |
| `SecondStepSettingsScreen` | screen | Reached from the settings                      |

## Business rules

1. Each change needs the password.
2. The recovery codes are shown once. The key and the codes are never stored.
3. A login that was made without the second step of a person who has one is only useful after a new sign-in.

## Data

Personal data: the key of the authenticator app and the recovery codes, in memory while the screen is open.

## Dependencies

`data/repositories/account` and `session`. `url_launcher` opens the authenticator app.
