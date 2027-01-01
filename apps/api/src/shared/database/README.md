# Database

The connection to PostgreSQL, and the one `UnitOfWork` of the app: whatever runs inside it is saved together or not at all.

## How many connections

PostgreSQL takes 100 connections (`max_connections`) and keeps 3 of them for superusers, so 97 are left for all copies of the app
and everything else that logs in. When none is left, it refuses the next one, whoever asks. Every process has three pools:

| Pool                | Setting              | Most | Used by                                   |
| ------------------- | -------------------- | ---- | ----------------------------------------- |
| The app's           | `DATABASE_POOL_SIZE` | 10   | Every use case, job and message           |
| The login's rules   | `LOGIN_POOL_SIZE`    | 5    | Our checks around the login, and sessions |
| The login's library | `LOGIN_POOL_SIZE`    | 5    | Better Auth                               |

One process therefore needs at most `DATABASE_POOL_SIZE + 2 × LOGIN_POOL_SIZE` = **20**, whatever it does:

| Container      | Copies | Most connections |
| -------------- | ------ | ---------------- |
| `api`          | 1      | 20               |
| `api-worker`   | 1      | 20               |
| `api-realtime` | 1      | 20               |
| Together       | 3      | 60               |

A pool opens a connection only when it needs one and closes it when it is idle, so the usual number is far lower. The sum counts
all the same: it is reached when there is the most to do.

**How many copies fit.** Keep about 10 connections free for `migrate`, the backup and a person who looks at the data. That leaves 87,
so **4 processes** fit with the sizes above, one more than today. During an update, old and new copies can run side by side: count both.

For more copies, do one of these:

- Make the pools smaller: with `DATABASE_POOL_SIZE=6` and `LOGIN_POOL_SIZE=2` a process needs 10, and 8 fit.
- Raise `max_connections`, and the memory of PostgreSQL with it.

A pool that is too small shows as waiting: whoever gets no connection of the login's in 10 seconds gets an error.
