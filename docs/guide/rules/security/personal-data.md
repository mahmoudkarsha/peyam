# Personal Data

Part of [Security](index.md). These rules make a project *able* to meet privacy laws such as the
EU's GDPR; they are not legal advice. The privacy policy, consent texts and contracts with
providers are legal documents and live outside the repo.

## How it works

### What counts as personal data

Personal data is **anything that relates to a person who can be identified**, directly or by
combining it with other data. That is much wider than names and emails:

| Kind | Examples |
|---|---|
| Direct identifiers | Name, email, phone number, postal address, national ID or passport number |
| Indirect identifiers | User ID, IP address, device ID, cookie ID, a photo, a precise location |
| Things about a person | Their orders, messages, payments, activity history, preferences |
| **Special categories** | Health, religion, ethnic origin, political opinion, sexual orientation, biometrics, criminal records; plus, by our own choice, national ID numbers and bank or card details |

A user ID alone doesn't name anyone, but it *points* to a person, so the rows it points to are
personal data too. That's why the rules elsewhere say "refer to people by ID" (OBS-LOG-06): an ID
in a log is far less dangerous than an email, but it's still not anonymous.

**Anonymized** data can no longer be linked to a person by anyone, so privacy rules stop applying
to it: `customer_name = 'Deleted user'` with the email and address removed. **Pseudonymized** data
has the identifiers replaced but could be linked back (a hash of an email, a user ID): it is still
personal data.

### The ideas behind the laws

Privacy laws (GDPR in the EU, and similar ones elsewhere) rest on a few ideas. Each one turns into
something a codebase must be able to do:

| Idea | In plain words | What the code must support |
|---|---|---|
| Purpose | Collect data for a stated reason, and use it only for that | Each field has a written reason (SEC-PII-01) |
| Minimization | Collect only what that reason needs | No "might be useful later" fields (SEC-PII-02) |
| Storage limitation | Keep it only as long as the reason lasts | Retention periods and a deletion job (SEC-PII-04) |
| Security | Protect it against leaks | Encryption, access control, no copies in logs (SEC-PII-03, 07) |
| Rights of the person | They may see, export, correct and erase their data | Export and erasure built in (SEC-PII-05, 06) |
| Accountability | Be able to show all of the above | `docs/personal-data.md` (SEC-PII-01) |

A person can ask "what do you hold about me?" or "delete me", and the answer is due within a
month. Without a list of where personal data lives, answering means searching the whole system by
hand, and something is always forgotten: a cache, a file bucket, a copy sent to the email
provider. The rules below make that list part of the code's documentation, so the answer is
routine.

### Why encryption at rest isn't one thing

| Layer | Protects against | Doesn't protect against |
|---|---|---|
| Disk encryption (the VPS provider's volume) | A stolen or badly wiped disk | Anyone who can query the database |
| Encrypted backups (DEP-BAK-02) | A leaked backup file | The live database |
| **Field encryption** in the app | A leaked database dump, a too-curious query, an SQL injection | The app itself, which holds the key |

Field encryption is the only layer that still works when someone gets the database, but it costs
something: an encrypted column can't be searched, sorted or indexed. That's why it is reserved for
the special categories (SEC-PII-03), where a leak does the most harm.

### Where personal data hides

The database is the obvious place. The others are where deletions are forgotten:

- **File storage:** uploaded documents and photos (DATA-SCH-05).
- **Logs, traces, error reports:** kept out by OBS-LOG-06 and OBS-FE-02, and their short
  retention (OBS-INFRA-04) limits what slips through.
- **Caches and search indexes:** Redis keys, a search engine's copy.
- **Backups:** everything above, for as long as backups are kept (DEP-BAK-05).
- **Third parties:** the email provider has every address you sent to; the payment provider has
  names and cards.
- **Clients:** a mobile app's local storage, a browser's `localStorage`.

## SEC-PII-01 Every project lists its personal data

`docs/personal-data.md` ([template](templates/personal-data.md)) lists, for the whole project:

- **SEC-PII-01a** Each kind of personal data: the fields, the feature that owns them, the reason,
  the retention period and where it is stored (table, bucket, cache).
- **SEC-PII-01b** Every third party that receives personal data: the service, what it receives,
  why, and the region it is stored in.
- **SEC-PII-01c** It is updated on the same branch as the code that changes what is stored (like
  DOC-FEAT-05). A project with no personal data at all says so in one line.

## SEC-PII-02 Each feature declares what it holds

The `## Data` section of every feature README (DOC-FEAT-02) has a `Personal data:` line: the
fields, why they are needed, and how long they are kept, or `None.`

```markdown
## Data

The `orders` and `order_lines` tables.

Personal data: the customer's name, email and delivery address, to deliver the order and send
updates; kept for 2 years after delivery, then anonymized.
```

- **SEC-PII-02a** A field is collected only when the feature uses it now. Optional fields stay
  optional in the API and the form.
- **SEC-PII-02b** `guide check` fails when the line is missing or left as the template's
  placeholder. Whether the list is *true* is checked in review (QUAL-REV).

## SEC-PII-03 Sensitive fields are encrypted in the app

Special categories (the table above) are encrypted field by field before they are written, with
**AES-256-GCM**:

- **SEC-PII-03a** The stored value is `<key version>:<iv>:<tag>:<ciphertext>`, each part base64, with
  a new random 12-byte IV for every write. The same input never gives the same output.
- **SEC-PII-03b** Keys come from the environment through the config module (SEC-SECRET-05):
  `PII_KEYS` holds every key by version (`1:<key>,2:<key>`), `PII_KEY_CURRENT` names the one used for new writes. A
  key is never the database password or any other secret.
- **SEC-PII-03c** Rotating a key adds a new version; old values stay readable, and a one-off job
  re-encrypts them before the old key is removed.
- **SEC-PII-03d** A field that must be found by exact value (a national ID at sign-up) gets a second
  column with an HMAC-SHA-256 of the normalized value (trimmed, lowercased), using its own key.
  Lookups compare the hash; the encrypted column is only decrypted for display.
- **SEC-PII-03e** One helper in the app's shared code does this; features never call the crypto
  library directly. It plugs into the ORM so entities see plain values:

  | Stack | Crypto | Hook |
  |---|---|---|
  | NestJS | `node:crypto` (`createCipheriv("aes-256-gcm", …)`) | MikroORM custom `Type`; in Drizzle, `customType` |
  | FastAPI | `cryptography` (`AESGCM`) | SQLAlchemy `TypeDecorator` |
  | Spring Boot | `javax.crypto` (`Cipher.getInstance("AES/GCM/NoPadding")`) | JPA `AttributeConverter` |
  | Flutter | Never: clients don't hold the keys | — |

- **SEC-PII-03f** The production environment variables, keys included, are backed up apart from
  the database (DEP-BAK-01): a backup without its key can't be read, and a key stored next to the
  backup protects nothing.

- **SEC-PII-03g** Secrets that customers store in the app, such as the API key of their own provider, are encrypted the
  same way, with the same keys. Three things differ, because nobody has to see them again:
  - The entity keeps the encrypted text. Only the call that needs the secret opens it, so no list and no log ever
    holds it in plain text, and the ORM hook isn't used.
  - The place (table, column, row, organization) is given to AES-GCM as *additional authenticated data*. Then a value that
    somebody copies into another customer's row can't be read there.
  - No endpoint gives the secret back. It can only be replaced.
- **SEC-PII-03h** A new key arrives in two steps: first `PII_KEYS` gets it on every copy of the app, then `PII_KEY_CURRENT`
  names it. In one step, a copy that has started already would write what the others can't read yet.

## SEC-PII-04 Data has an end date

- **SEC-PII-04a** Every kind of personal data in `docs/personal-data.md` has a retention period:
  "until the account is deleted", "2 years after delivery", "10 years (tax law)".
- **SEC-PII-04b** Each app with time-based retention has a purge command
  (`node dist/cli.js purge-expired-data`, `python -m app.jobs.purge_expired_data`, a Spring
  `ApplicationRunner` started with `--job=purge-expired-data`). It deletes or anonymizes what is past
  its period, in batches, and is safe to run twice.
- **SEC-PII-04c** A schedule outside the app starts it daily (the [deployment](../../choices/deployment/index.md)
  option says which), so it runs once
  even when the app has several replicas. Its log line reports counts, never the data (OBS-LOG-05).

## SEC-PII-05 Erasure

When a person deletes their account or asks to be erased:

- **SEC-PII-05a** One use case, `erase-person`, coordinates it: it calls each feature that holds
  personal data through that feature's public entry point (STR-08), and each feature deletes or
  anonymizes its own data, including uploaded files and cache entries. A new feature that
  stores personal data adds itself to `erase-person` on the same branch.
- **SEC-PII-05b** Deleted means gone, also for soft-deleted rows (DATA-SCH-03c). When a record must
  be kept by law (an invoice), it stays, and the personal fields not required by that law are
  anonymized.
- **SEC-PII-05c** Third parties holding the person's data are asked to delete it through their API
  where they have one, or by the documented manual step in `docs/personal-data.md`.
- **SEC-PII-05d** It completes within 30 days of the request.
- **SEC-PII-05e** Backups are not edited: the person's data disappears as old backups expire
  (DEP-BAK-05). Each erasure is recorded in an `erasures` table holding only the person's ID and
  the date, and in a log line `person erased` with the same two.
- **SEC-PII-05g** A restore brings erased people back, and replaces the `erasures` table with an older one. So the
  restore runbook (DEP-BAK-10e) has two extra steps:

  1. **Before:** save the newest list there is. When the database still answers, export the table from it. When it is lost,
     restore `latest` first and export the table from that, also when the backup you want is an older one.
  2. **After:** run `erase-person` for every ID on the saved list, and for every `person erased` log line that is newer
     than the list. Running it twice for the same person does no harm.
- **SEC-PII-05f** A test creates a person with data in every feature, runs `erase-person`, and
  checks nothing personal is left (TEST-LVL).

## SEC-PII-06 Export

- **SEC-PII-06a** One use case, `export-person`, collects a person's data from every feature
  through their public APIs and returns it as a single JSON document. Like erasure, a new feature
  that stores personal data adds itself on the same branch.
- **SEC-PII-06b** Whether people trigger it themselves (a "Download my data" button) or the team runs
  it on request is the project's choice; the use case exists either way.

## SEC-PII-07 No personal data outside its home

- **SEC-PII-07a** Not in logs, traces, metrics or error reports (OBS-LOG-06, OBS-FE-02). The one
  exception is the client IP address in request spans and gateway logs: it's needed against abuse
  (SEC-HTTP-07) and expires with them (OBS-INFRA-04).
- **SEC-PII-07b** Not in URLs: an email or name in a path or query string ends up in logs, browser
  history and the `Referer` header. Look-ups by email use a `POST` body.
- **SEC-PII-07c** Not on laptops or in tests: production data stays in production
  (DATA-SEED-05); test data is generated (TEST-BODY).
- **SEC-PII-07d** In clients, only what the screen needs: tokens and personal data are not kept in
  `localStorage` or plain `SharedPreferences`; Flutter uses `flutter_secure_storage` for anything
  sensitive.

## SEC-PII-08 Third parties

- **SEC-PII-08a** A new service that receives personal data (email, SMS, payments, analytics, AI
  APIs) is added to `docs/personal-data.md` before it is used, with what it receives and where it
  stores it.
- **SEC-PII-08b** It receives only the fields it needs: an email provider gets the address and
  the message, not the whole customer record.
- **SEC-PII-08c** An analytics or tracking tool that sets cookies or identifies people needs an
  ADR (it usually also needs a consent banner).

## SEC-PII-09 When data has leaked

- **SEC-PII-09a** The team writes down at once what happened, when somebody noticed it, whose data it is and what was done. Also when it turns out to be harmless.
- **SEC-PII-09b** Under the GDPR, the authority hears of it **within 72 hours** after somebody noticed it, unless there is hardly any risk for the people
  concerned (Article 33). When the risk for them is high, they are told too, without delay (Article 34). A project that stores data for a client tells the client at
  once. Whoever is responsible for privacy decides, not the developer alone.
- **SEC-PII-09c** `docs/personal-data.md` names that person, and the authority.

What to do first is in the runbook [Somebody attacks](../production/production-down.md).

*Checked: the field format of SEC-PII-03a was tested with Node 24 `node:crypto` and Python
`cryptography` 51. The same input gave a different value each time, values from two key versions
were both readable, a changed byte was rejected, the lookup hash matched across case and spaces,
and Python decrypted a value written by Node. The Java converter, the purge command and
`erase-person` were not run.*
