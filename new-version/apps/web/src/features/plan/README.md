# Plan

What the plan of an organization means in the web app: its page, its notices, and read-only.

## Responsibilities

- The page `/administration/plan`: the plan, its end, people and storage against the limits, other plans, how to reach the provider.
- The quiet notices above the pages, and what is not offered while the organization is read-only.

Not responsible for: refusing anything. The API does, and its error is shown in words.

## Public API

| Name            | Kind      | Purpose                                             |
| --------------- | --------- | --------------------------------------------------- |
| `loadPlanPage`  | loader    | The page, for the router                            |
| `PlanNotices`   | component | The notices, for the layout and the chat list       |
| `ReadOnlyHint`  | component | Why something isn't offered                         |
| `useIsReadOnly` | hook      | Whether the plan has ended, as every member is told |

## Business rules

1. Every member hears that the organization is read-only. Owners and admins hear of the days after the paid time, owners of the storage from 80 %.
2. The page is for who the API shows the plan to (`subscription:read`).
3. Nothing is paid in the app.

## Data

Server state: the plan (`GET /v1/subscription`), the offered plans (`GET /v1/plans`), `isReadOnly` of the settings.

Personal data: None.

## Dependencies

- authentication, for the rights of the user.
