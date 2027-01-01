# Storage: Uploads

Part of [File storage](index.md). From the moment a file arrives until it may be used. What is checked in every upload is
[SEC-IO-05](../../rules/security/input-and-output.md); looking for viruses is the choice [`file-scan`](../file-scan/index.md).

## How it works

### A file is a guest at the door

An uploaded file comes from somebody we can't see into. It may be what it says, it may be a web page that calls itself `invoice.pdf`, or it may
carry a virus. Checking takes time: a scanner needs seconds for a large file, and is sometimes down. The user shouldn't wait for that with a
spinning wheel, and other users shouldn't get the file before it is done.

So every file has a **status**, and only one of the three gives out links:

```mermaid
stateDiagram-v2
  [*] --> PENDING: uploaded
  PENDING --> READY: the checks are fine
  PENDING --> REJECTED: wrong type, or a virus
  PENDING --> PENDING: scanner is down, try again later
  READY --> [*]: deleted by a user
  REJECTED --> [*]: row deleted after 30 days
```

The important arrow is the one from `PENDING` to itself. When a check **can't run**, the file waits. It is never let through because nobody could
look at it. The app goes on working, and new files are ready some minutes later.

### Two ways in

| | Through the backend | Directly to the storage |
|---|---|---|
| For | Photos, and files up to about 20 MB | Larger files: videos, archives, scans |
| The request | One: the file, to our API | Three: ask for a link, send the file there, say it is done |
| Costs the backend | The whole file passes through it, and through its memory | Almost nothing |
| Checked | In the request, or by the job | Always by the job: the backend has not seen the file |

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant S as Storage
  B->>A: POST /v1/files (name, type, size)
  A->>A: may this user? type allowed? not too large?
  A-->>B: file ID and an upload link, valid for 5 minutes
  B->>S: PUT the file: incoming/3f/3f2a…
  B->>A: POST /v1/files/{fileId}/complete
  A-->>B: 204, the file is PENDING
  Note over A,S: The job, seconds later
  A->>S: copy incoming/3f/3f2a… to 9c/9c71…
  A->>S: read 9c/9c71…: right type? a virus?
  A->>A: READY, now with the key 9c/9c71…
  B->>A: GET /v1/files/{fileId}: READY
```

### Why the file is copied before it is checked

The upload link works for five minutes, not once. Somebody could upload a clean file, wait until it is `READY`, and then send another one with the same
link. The checked file would be replaced by one that nobody checked.

So the check begins with a copy to a **new key**. No link to write there was ever made, so what was checked is what users get. Inside one storage the
copy is fast, because the file doesn't travel through the backend.

## DEP-FILE-09 Every file has a status

- **DEP-FILE-09a** All uploaded files have a row in one table, `files`, which belongs to the feature `files`. Other tables refer to it: `invoices.file_id`.

  ```sql
  create table files (
    id uuid primary key,
    status text not null default 'PENDING',
    file_key text unique,               -- where the file is. Empty until a direct upload is copied
    upload_key text unique,             -- where a direct upload arrives. Empty when the backend stored the file
    file_name text not null,            -- what the user called it, only to show
    content_type text not null,
    size_bytes bigint not null,
    reject_reason text,
    uploaded_by uuid not null,
    created_at timestamptz not null default now(),
    uploaded_at timestamptz,            -- the file has arrived, so it can be checked
    constraint files_status_check check (status in ('PENDING', 'READY', 'REJECTED'))
  );
  create index files_pending_idx on files (uploaded_at) where status = 'PENDING';
  ```

- **DEP-FILE-09b** Only a `READY` file gets a link, is published or is read by another feature. The function that makes links checks it, so no
  feature can forget. Until then, the API answers with the status, and the page says "being checked".
- **DEP-FILE-09c** A file is made `READY` in the request itself only when the backend has checked everything there: photos that it saved again
  (DEP-FILE-16), and with `file-scan: none` also other files that came through the backend.
- **DEP-FILE-09d** A rejected file is deleted at once. Its row stays for 30 days with the reason (`MISSING`, `WRONG_TYPE`, `VIRUS`), so the
  user can be told: "This file was not accepted."

## DEP-FILE-10 The check is a job

- **DEP-FILE-10a** A worker in the backend looks every few seconds for rows that are `PENDING` with an `uploaded_at`, oldest first. The table is the list of
  work, so a restart loses nothing and no queue is needed.
- **DEP-FILE-10b** It copies a direct upload to a new key, compares the first bytes with the type (SEC-IO-05b), and gives the file to the scanner.
- **DEP-FILE-10c** When a step fails, because the storage or the scanner is down, the file stays `PENDING` and is tried again: after a minute, then less often, at
  least every hour. **Never** is a file let through because it could not be checked.
- **DEP-FILE-10d** Two workers may check the same file at the same time. The two statements make sure that only one of them finishes, and that the row always says
  where the file is:

  ```sql
  -- claim: a direct upload gets a new key before it is copied there
  update files f
  set file_key = case when f.upload_key is null then f.file_key else $2 end
  from (select id, file_key from files where id = $1 and status = 'PENDING' for update) old
  where f.id = old.id
  returning f.id, f.upload_key, f.file_key, f.content_type,
    case when f.upload_key is null then null else old.file_key end as previous_key;

  -- finish: no row means that another worker was faster
  update files set status = $3, reject_reason = $4
  where id = $1 and file_key = $2 and status = 'PENDING';
  ```

- **DEP-FILE-10e** A file that is `PENDING` for more than an hour is logged as an error, once per hour with the number of such files. Users wait for them.

## DEP-FILE-11 Large files go directly to the storage

- **DEP-FILE-11a** From about 20 MB, the client gets a signed link to upload with, for `incoming/<random key>`. Nobody gets a link to read from there.
- **DEP-FILE-11b** The backend checks the user, the type and the size **before** it makes the link. Type and size are part of the signature, so the storage
  refuses another one.
- **DEP-FILE-11c** The type in the link is still only what the client said. The job looks at the content.
- **DEP-FILE-11d** With `disk` there is no storage server, so the link leads to the backend: `PUT /v1/files/{key}`. It writes the body to the disk part by part and
  stops when it is longer than announced. The code of the features is the same.
- **DEP-FILE-11e** With `s3`, the provider's bucket needs a CORS rule: `PUT` with the header `content-type`, from the addresses of our web apps. SeaweedFS allows it already;
  the signature is what protects it.
- **DEP-FILE-11f** One `PUT` can be up to 5 GB with most providers. Larger files need an upload in parts, which is an ADR.

## DEP-FILE-12 Nothing is left behind

A user closes the browser in the middle of an upload. The row stays, or half a file. One command, `clean-up-files`, runs once a day like the
one for old personal data (SEC-PII-04c):

| Deletes | When it is older than |
|---|---|
| Rows without `uploaded_at`: the file never came | 24 hours |
| Files in `incoming/`, with `deleteBefore` | 48 hours, but not while files are waiting for the scanner |
| Rows that are `REJECTED` | 30 days |
| Files that nothing refers to any more | 24 hours after they became `READY` |

- **DEP-FILE-12a** A file that waits for a check is not a leftover, however old it is. While there is one, the command leaves `incoming/` alone.
- **DEP-FILE-12b** It logs how many it deleted (OBS-LOG-05). Running it twice is fine.

## DEP-FILE-13 Limits

- **DEP-FILE-13a** Each kind of upload has its own size limit and list of types, next to each other in the code of the feature: a profile photo 10 MB, a contract 50 MB.
- **DEP-FILE-13b** A user has at most 20 files that are `PENDING`. Otherwise one user keeps the scanner busy for everybody, or fills the disk with unfinished uploads.
- **DEP-FILE-13c** All files of a user, or of an organization, together have a limit too: the sum of `size_bytes` of everything that isn't `REJECTED`. With
  [plans](../payments/index.md), it is one of the plan's limits.
- **DEP-FILE-13d** Over a limit the API answers `422` with a code of its own (DES-ERR-02), before a link is made. The rate limit is SEC-HTTP-07.

## Templates

[templates/nestjs/file-storage/](templates/nestjs/file-storage/check/check-file.ts): `check/` has the job, and the two classes the project
writes itself: `FileRecords` (the statements above) and the bound `FileScanner`. `direct-uploads.ts` has an implementation for S3 and one for the disk.

*Checked with SeaweedFS 4.54, Caddy 2.11 with the generated Caddyfile, ClamAV 1.5.5, Postgres 17 and the NestJS templates (Node 24, AWS SDK 3.1195, `file-type` 22, strict TypeScript):*

- *The whole way of a file, on SeaweedFS and on the disk: `READY`, wrong type, virus, never uploaded, and scanner down and back again.*
- *A second upload with the same link didn't change the checked file. Two checks at the same moment left one file and one `READY` row; the two SQL statements gave the same outcome in Postgres.*
- *Through Caddy, an upload link was refused (403) for a longer file, another type and another key, and for copying another file with `x-amz-copy-source`. A browser's
  `OPTIONS` was answered for another address.*
- *Not run: a real web app that uploads from a browser, the worker inside NestJS, a remote provider, the FastAPI and Spring Boot versions.*
