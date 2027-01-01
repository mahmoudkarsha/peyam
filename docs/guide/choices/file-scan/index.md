# File Scan

**Choice, per project with [storage](../storage/index.md).** Whether uploaded files are checked for viruses. Setting: `file-scan:` in
[`project.yml`](../../project-file.md). Default: `none`.

## How it works

### What a scanner does

A virus scanner has a list of **signatures**: patterns of millions of files that are known to be bad. It opens the file, also a ZIP inside a ZIP or a macro inside a
document, and compares. It answers "clean", or the name of what it found. The list grows every day, so the scanner downloads the changes.

It finds what somebody has already found. A virus that was made this morning for one company passes. So a scanner is **one more wall**, and never a reason to
leave out another: allowed types, random keys, an address of their own for files, and photos that are saved again.

### Who is protected

Files hardly ever attack our server, because it never runs them. They attack the **person who opens them**: an applicant sends a CV with a macro, and somebody in the
personnel office opens it. They trust it because it came from our app.

```mermaid
sequenceDiagram
  participant U as Applicant
  participant A as API
  participant S as Storage
  participant V as Scanner
  participant P as Personnel office
  U->>A: cv.docx
  A->>S: store it
  A-->>U: thanks, being checked (PENDING)
  A->>V: is this clean?
  alt clean
    V-->>A: clean
    A->>A: READY
    P->>A: open it
    A-->>P: a link
  else a virus
    V-->>A: found: Doc.Macro…
    A->>S: delete it
    A->>A: REJECTED
  else the scanner is down
    A->>A: stays PENDING, try again later
  end
```

### The options

| `file-scan:` | Pick it when | Costs |
|---|---|---|
| `none` | Users upload only photos, which the backend saves again. Or they upload documents that only they open themselves | Nothing |
| [`clamav`](clamav.md) | One user's files are opened by other people: documents, CVs, attachments | A container with 2 to 3 GB of memory. Files are ready some seconds later |

The memory is often more than the rest of the project needs together. That is why `none` is the default, and why the question is "who opens these files?" and
not "do we want to be safe?".

## DEP-SCAN-01 The project declares it

`file-scan: none` or `clamav` in `project.yml`. The apps get the same value as `FILE_SCAN`.

## DEP-SCAN-02 When it is required

- **DEP-SCAN-02a** `clamav`, as soon as a file that one user uploaded can be opened by somebody else, and it isn't a photo that was saved again (DEP-FILE-16).
  Our own staff is "somebody else" too.
- **DEP-SCAN-02b** A project that must do it but leaves it out writes an ADR that says who opens the files and what protects them.

## DEP-SCAN-03 What each answer means

- **DEP-SCAN-03a** Every file goes through the same steps ([DEP-FILE-10](../storage/uploads.md)). The scan is the last one.

  | Answer | The file |
  |---|---|
  | Clean | `READY` |
  | Something was found | `REJECTED` with `VIRUS`, and deleted |
  | Too large or too deeply packed to look at everything | The same: we don't pass on what we couldn't read |
  | Anything else: no connection, a timeout, an error | Stays `PENDING`, and is tried again |

- **DEP-SCAN-03b** Only the exact answer "clean" counts as clean. The code never treats an error, an empty answer or an answer it doesn't know as one.
- **DEP-SCAN-03c** The app starts and works without the scanner, and `/health/ready` doesn't look at it. Only new files wait.

## DEP-SCAN-04 What is told to whom

- **DEP-SCAN-04a** The user reads "This file was not accepted", without the name of the virus. Somebody who tries things out learns nothing from it.
- **DEP-SCAN-04b** The log has a warning `file rejected` with the file's ID, the user's ID and what was found. It has no file name, which may contain personal data (OBS-LOG-05).

## DEP-SCAN-05 Developers and tests

- **DEP-SCAN-05a** Outside Docker, `FILE_SCAN=test` binds the **test scanner**. It finds only the [EICAR test text](https://www.eicar.org/download-anti-malware-testfile/), a harmless line that
  every scanner reports. So nobody needs 2 GB for a scanner to write code, and all three answers can be tried.
- **DEP-SCAN-05b** The app refuses to start with `FILE_SCAN=test` when `ENVIRONMENT` is `staging` or `production`.
- **DEP-SCAN-05c** Integration tests cover a clean file, the EICAR text, and a scanner that is down: the file stays `PENDING`, and is `READY` after the next try.
- **DEP-SCAN-05d** The EICAR text is written in two parts in the code. Otherwise the virus scanner of a developer's computer deletes the test.

## DEP-SCAN-06 Enforced in CI

`guide check` fails when `file-scan` has another value, when it is set without storage, and when `file-scan: clamav` has no service `clamav` on the server.

## Templates

| File | What it is |
|---|---|
| [templates/nestjs/file-scan/clamav-scanner.ts](templates/nestjs/file-scan/clamav-scanner.ts) | Asks ClamAV |
| [templates/nestjs/file-scan/test-scanner.ts](templates/nestjs/file-scan/test-scanner.ts) | Finds only the EICAR text |

Both go next to the folder `file-storage/`, whose `FileScanner` they implement.

*Checked: the test scanner found the EICAR text, also when it arrived in two parts, and `guide check` found a missing service. What ClamAV did is on [its page](clamav.md). Not
run: the refusal to start with the test scanner on a server, which each project writes itself.*
