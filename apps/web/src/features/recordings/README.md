# Recordings

The recorded calls of an organization, for its owners.

## Responsibilities

- `/recordings`: search by day, state, person and conversation, play, download, delete for good, and what is still being
  recorded or failed.
- `/recordings/accesses`: who played, downloaded or deleted which recording, named by its conversation and time. A
  deleted one has only its ID.

## Public API

The loaders of the two pages, and of the tabs around them, for the router.

## Business rules

1. Only owners see the pages (ADR 0006), also not an admin. The router asks with `RequirePermission`.
2. A link is asked for when somebody plays or downloads, because the API writes that down. It lives five minutes, in the state
   of the player only: never in a cache, a log or the address.
3. Deleting asks first, and can't be undone. What is still being recorded can't be deleted.
4. The name of a person in the filter isn't in the address, which the browser keeps in its history.

## Data

`/v1/recordings`, `/v1/recording-accesses`, and `/v1/members` for the filter. The list of accesses has only IDs, so each
recording of a page is asked for (`GET /v1/recordings/{recordingId}`, which writes nothing down). While something is being recorded, the list looks
again every 15 seconds.

Personal data: names of the people in a call and of who opened it, shown and never stored.

## Dependencies

`authentication` for what the user may do, `calls` for the length of a call.
