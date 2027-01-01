# Notifications

The question whether the person wants notifications on this phone.

## Responsibilities

- Asks once, above the screens of a signed-in person
- The switch stands in the settings

## Public API

| Name                 | Kind   | Purpose                  |
| -------------------- | ------ | ------------------------ |
| `NotificationPrompt` | widget | The question, on top     |

## Business rules

1. Nothing is registered and the phone isn't asked before the person says yes.
2. Without the configuration of Firebase, or when the server has no phone notifications, nothing is shown.

## Data

Who agreed or said "not now", and the ID of the registration, in the settings of the phone.

Personal data: the person's ID and the registration. The token of Firebase is sent to the API and not kept.

## Dependencies

`data/repositories/notifications`.
