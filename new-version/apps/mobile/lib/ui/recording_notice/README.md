# Recording notice

Tells members that calls are recorded, or no longer.

## Responsibilities

- Covers the app until the change is confirmed

Not responsible for:

- Anything about recordings themselves: members never see them

## Public API

| Name                  | Kind   | Purpose                              |
| --------------------- | ------ | ------------------------------------ |
| `RecordingNoticeGate` | widget | Around the signed-in part of the app |

## Business rules

1. Nothing behind it can be used until it is confirmed.

## Data

Only whether calls are recorded and since when.

Personal data: None.

## Dependencies

`data/repositories/notice`.
