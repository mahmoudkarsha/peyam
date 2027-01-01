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
4. **Read-only.** What the API refuses then is not offered, and what it still takes stays. The list of the API is `STILL_WORKS`
   (and `LIVE_STILL_WORKS` for live messages) in [read-only.ts](../../../../api/src/shared/authorization/read-only.ts): whoever
   adds an action to the app looks there. A refused action is hidden, and `ReadOnlyHint` says once why, where it would have been.
   When the thing itself stays, such as a contact without a conversation, its button is disabled under that hint. Use
   `useIsReadOnly`, never an own check.

   | Not offered                                                                      | Stays                                                         |
   | -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
   | A new chat, group or channel; writing, files, voice notes; reply and edit; retry | Reading, receipts, typing, poke, copy, delete, export         |
   | Renaming a group, its picture, adding members, making an admin                   | Removing a member, leaving, deleting the group                |
   | A new contact; opening a contact without a conversation                          | Opening a conversation, removing a contact                    |
   | A new call, also "call again"                                                    | Answering, joining and ending a call that goes on             |
   | Inviting, adding and changing members, sending an invitation again, settings     | Removing and signing out, revoking, recording off, the export |
   |                                                                                  | The own account, playing and deleting recordings              |

## Data

Server state: the plan (`GET /v1/subscription`), the offered plans (`GET /v1/plans`), `isReadOnly` of the settings.

Personal data: None.

## Dependencies

- authentication, for the rights of the user.
