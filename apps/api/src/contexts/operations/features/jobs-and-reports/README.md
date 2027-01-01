# Jobs and reports

Super admins see what happened, and which background work failed.

## Responsibilities

- The audit log of the whole platform.
- Failed jobs, and trying them again.

Not responsible for: writing the audit entries (their areas), the overview ([customer-organizations](../customer-organizations/README.md)).

## Public API

None.

## Business rules

1. Only super admins (`platformAuditLog:read`, `platformJob:read`, `platformJob:retry`).
2. The audit log is newest first, also entries of no organization, filtered by organization, actor, and action.
3. `metadata` is shown only for what was done in the operations console. The rest may hold customers' data, such as the name of a thing.
4. Failed jobs are newest first, without what the job was given and without the error's text, only its code.
5. Reading failed jobs is written to the audit log, once per super admin within an hour.
6. Only a failed job can be tried again (`JOB_NOT_FAILED`, `JOB_NOT_FOUND`). Of two tries at the same moment, one counts. It is written to the audit log (`job.retried`).
7. A queue is one that the app works on, or one that has failed jobs, also of a kind that is gone from the code. Anything else is refused.

## Data

None of its own.

Personal data: shows the IDs and addresses in the audit log, to find out what happened; stores nothing.

## Dependencies

- `organizations`: `AuditLogQueries.listOfPlatform`.
- The job queues (`shared/jobs`).
