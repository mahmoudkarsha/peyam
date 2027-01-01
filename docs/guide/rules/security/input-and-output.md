# Input and Output Safety

Part of [Security](index.md).

Everything that comes from outside (a request, a file, a header, a webhook, a message from another
system) is untrusted until it has been checked.

## SEC-IO-01 Validate at the edge

- **SEC-IO-01a** Every request body, query parameter, path parameter and header the app reads is
  validated against a schema in the API layer, before a use case sees it. Failures return
  `VALIDATION_FAILED` with the fields in `errors[]` (DES-ERR-05).
- **SEC-IO-01b** The schema matches the OpenAPI spec (API-CON): types, formats, enums, required
  fields, and a maximum length on every string and a maximum size on every array.
- **SEC-IO-01c** Unknown fields are rejected, not silently dropped, so a client mistake is seen at
  once:

  | Stack | Setting |
  |---|---|
  | NestJS | `new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, global |
  | FastAPI | `model_config = ConfigDict(extra="forbid")` on every request model (a shared base class) |
  | Spring Boot | `spring.jackson.deserialization.fail-on-unknown-properties: true`, and `@Valid` on every `@RequestBody` |

- **SEC-IO-01d** The request body size is capped at the gateway and the framework, at 1 MB. The generated Caddyfile does it for every backend, except for uploads: a body of `multipart/form-data`, and with
  `storage: disk` the paths under `/v1/files/`. Each of them has its own limit in the app ([DEP-FILE-13](../../choices/storage/uploads.md)).
- **SEC-IO-01e** Business rules are still checked in the domain (DES-DOM); edge validation checks
  shape, not meaning.

## SEC-IO-02 Explicit request types, never entities

A request maps to its own DTO or request model, and the use case copies the fields it allows onto
the entity. A request body is never bound straight to an ORM entity or document, so a client
can't set fields it shouldn't (`role`, `price`, `ownerId`): the "mass assignment" attack.

## SEC-IO-03 Queries are always parameterized

- **SEC-IO-03a** Database queries go through the ORM or query builder with parameters. Raw SQL,
  where it's allowed (TECH-DATA-01b), uses bound parameters: `sql\`… where id = ${id}\`` in
  Drizzle and MikroORM's tagged templates, `text("… where id = :id")` in SQLAlchemy, `:id` in JPA.
- **SEC-IO-03b** Building a query by string concatenation, `+`, f-strings, `format()` or
  `String.format` is banned, including for table or column names. A dynamic sort column is
  picked from an allowlist (`{ createdAt: orders.createdAt }`), never copied from the request.
- **SEC-IO-03c** The same holds for MongoDB: query objects are built from validated values, and
  operators (`$where`, `$regex`, keys starting with `$`) never come from user input.
- **SEC-IO-03d** Shell commands are never built from input. When a process must be started, it is
  called with an argument list (`execFile`, `subprocess.run([...])`, `ProcessBuilder`), never
  through a shell.

## SEC-IO-04 Output is escaped

- **SEC-IO-04a** React escapes everything it renders. `dangerouslySetInnerHTML` is banned, except
  for HTML that has been through DOMPurify in the same file, with a comment saying where the HTML
  comes from.
- **SEC-IO-04b** No `eval`, `new Function`, or strings passed to `setTimeout`.
- **SEC-IO-04c** User-supplied URLs rendered as links are checked to be `http:` or `https:`, so a
  `javascript:` URL can't run.
- **SEC-IO-04d** Flutter: user content shown in a WebView or with an HTML-rendering widget goes
  through the same sanitizing; `Text` widgets need nothing.

## SEC-IO-05 File uploads

- **SEC-IO-05a** Every upload endpoint has a size limit and a list of allowed types.
- **SEC-IO-05b** The type is checked from the file's content (its first bytes), not from the
  extension or the `Content-Type` the client sent. The library is in [TECH-LIB-01](../tech-stack/libraries.md). Old Office files (`.doc`, `.xls`) aren't
  in the lists of allowed types: they can carry macros without showing it in their name.
- **SEC-IO-05c** The file goes through `FileStorage`
  ([DEP-FILE-02](../../choices/storage/index.md)) under a random key, never under
  the client's file name, never next to the app's code and never anywhere the web server serves
  directly. With `storage: disk` that is the separate volume of DEP-FILE-03.
- **SEC-IO-05d** Downloads are served with `Content-Disposition: attachment`,
  so an uploaded HTML or SVG file can't run in the app's origin. Only the short list of safe types in
  [DEP-FILE-14](../../choices/storage/serving.md) may be opened in the browser.
- **SEC-IO-05e** Nobody gets a file before it is checked: it has a status, and only `READY` gives out links
  ([DEP-FILE-09](../../choices/storage/uploads.md)). A check that can't run is not a check that passed.
- **SEC-IO-05f** Files that other people open, such as documents and attachments, are also checked for viruses
  ([DEP-SCAN-02](../../choices/file-scan/index.md)). Photos are saved again instead ([DEP-FILE-16](../../choices/storage/serving.md)).
- **SEC-IO-05g** A program that opens documents or web pages of strangers, to read or convert them, runs in an app of its own without secrets: `access: isolated`
  ([ACCESS-05](../../choices/access/index.md)).

## SEC-IO-06 Outgoing requests to user-given URLs

A backend that fetches a URL given by a user (webhooks, link previews, imports) checks it against
an allowlist of hosts, or at least blocks private, loopback and link-local addresses after DNS
resolution, follows no redirects to them, and has a timeout. Otherwise a user can make the server
call `http://localhost:…` or the cloud metadata service: server-side request forgery (SSRF).

## SEC-IO-07 Errors reveal nothing inside

Responses never contain stack traces, SQL, file paths, class names or library versions. Every
error leaves through the global error handler as Problem Details (DES-ERR-05); `INTERNAL_ERROR`
has a generic `detail`, and the details go to the logs (OBS-LOG-05).

## SEC-IO-08 Enforced by linters

| Stack | Rules |
|---|---|
| TypeScript | oxlint `no-eval`, `no-new-func`, `typescript/no-implied-eval`, `react/no-danger` |
| Python | Ruff `S` (flake8-bandit): `S608` string-built SQL, `S602`/`S604` shell calls, `S307` `eval` |
| Java | PMD and review; SonarQube's security rules where it runs (QUAL-SONAR) |
| Everything else | Review (QUAL-REV) |

*Checked: Ruff 0.17 with `S` flagged an f-string query, a concatenated query (`S608`), a
`shell=True` call (`S602`) and `eval` (`S307`) in a sample file. The other settings were not run.*
