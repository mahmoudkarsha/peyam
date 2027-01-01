# Jobs

Setting: `async.jobs`. Work that the app does later, for itself. What holds for all messages is in [Async](../index.md).

## How it works

A job waits in a list. A **worker**, a loop in the app, takes the first one, locks it so that no other worker takes it too, does the work, and marks it as done. When the worker crashes, the
lock runs out, and somebody else gets the job.

```mermaid
stateDiagram-v2
  [*] --> waiting
  waiting --> running: a worker takes it
  running --> done
  running --> waiting: failed, try again later
  running --> waiting: the worker crashed
  running --> failed: too many tries
  failed --> waiting: a person sends it again
  done --> [*]: deleted after some days
```

## ASYNC-JOB-01 A good job

- **ASYNC-JOB-01a** Small: one email per job, not one job for 5,000 emails. When number 3,000 fails, the first 2,999 aren't sent again.
- **ASYNC-JOB-01b** It knows IDs, and reads the newest state when it runs. The order may have been cancelled in the meantime.
- **ASYNC-JOB-01c** It has a longest time. After that it counts as failed.
- **ASYNC-JOB-01d** Its place is in the feature it belongs to. It calls a use case, like a controller does.

## ASYNC-JOB-02 The user sees it

When a user waits for the result, such as an export, the API answers `202` with the ID of the export, and the page asks for its state every few seconds. The state is in a table of the feature, not in
the queue: the queue forgets.
