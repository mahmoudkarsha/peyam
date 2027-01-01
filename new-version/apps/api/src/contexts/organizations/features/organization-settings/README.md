# Organization settings

What the owners decide for everybody: calls, recording, uploads and devices.

## Responsibilities

- The settings, and what of it the server can do.
- Telling every member that calls are recorded, or no longer are.
- Sending the settings to everybody who is connected after each change (`ORGANIZATION_SETTINGS_CHANGED`), also when the plan switched something off.

Not responsible for: holding the settings. Each feature asks `OrganizationPolicies` when it does its work.

## Public API

| Name                          | Kind    | Purpose                                                       |
| ----------------------------- | ------- | ------------------------------------------------------------- |
| `OrganizationPolicies.of`     | Service | The settings of an organization at this moment                |
| `OrganizationSettingsChanged` | Event   | Some of them have other values now                            |
| `RecordingSwitched`           | Event   | Recording was switched on or off: every member has to know it |

## Business rules

1. Every member reads them, and only owners change them. Recording follows [ADR 0006](../../../../../../../docs/adr/0006-recordings-belong-to-the-organization.md): nobody of the platform sees or switches it.
2. A new organization has the defaults of `DEFAULT_SETTINGS`: calls are on, recording is off, and recordings are kept until somebody deletes them.
3. Recording is switched on only when the server has a recorder (`RECORDING_UNAVAILABLE`). It can always be switched off.
4. An upload can't be larger than the server takes (`ORGANIZATION_UPLOAD_LIMIT_TOO_HIGH`). When the server takes less later, less is shown and allowed.
5. `groupCallsAvailable` and `recordingAvailable` say what the server can do: `LIVEKIT_PUBLIC_URL`, and `RECORDING_ENABLED` with it.
6. After each switch of recording, every member gets a notice that is `PENDING` until they confirm it. Whoever joins later gets it only while calls are recorded.
7. A confirmation names the switch that it is for (`changedAt`). When somebody switches it again in the meantime, the new notice stays.
8. Recording also has to be in the plan (`FEATURE_NOT_IN_PLAN`). When a plan without it begins, it goes off, and the owners get an email. A plan that has ended stops it too, and when it is paid again, it is as it was.
9. An owner can require a second step for everybody (`secondStepRequired`). They need one themselves, so that they don't lock themselves out. Whoever has none reaches only their own account from then on (`SECOND_STEP_REQUIRED`), and their live connection ends.
10. `isReadOnly` says to every member that the plan has ended. Then an owner can only switch recording off.
11. With `singleDevice`, a new login ends the others (`authentication`). Switching it on ends nobody.

## Data

`organizations.organization_settings`, one row once something was changed. Written to the audit log as `organization-settings.changed`, with the values before and after, and `recording-notice.confirmed`.

Personal data: none here. What somebody confirmed is in their [profile](../member-profiles/README.md).

## Dependencies

- [member-profiles](../member-profiles/README.md): since when somebody is here, and what they confirmed.
- `shared/live`: sending.
