# File Scan: ClamAV

Part of [File scan](index.md), whose rules apply first. The option `clamav`: the free scanner [ClamAV](https://docs.clamav.net/), in a container of the project.

## How it works

The container runs two programs. `clamd` keeps all signatures in memory and answers over the network. `freshclam` looks for new signatures once a day and tells `clamd` to
load them.

That explains its two habits. It needs **a lot of memory**, for some million patterns, even when nobody uploads anything. And it needs **some time to start**: about 20 seconds with signatures on
its volume, and some minutes for the first time, when it downloads the changes.

The backend sends the file over a connection, part by part, and gets one line back: `stream: OK`, or `stream: <name> FOUND`.

## DEP-CLAMAV-01 The container

- **DEP-CLAMAV-01a** `guide update` writes the service `clamav` into the Compose files of the full stack and of the servers, with the official image and a fixed version. On servers with an ARM
  processor, use the tag with `-debian`; the normal one is only for Intel and AMD.
- **DEP-CLAMAV-01b** It has no port to the outside. ClamAV has no login: whoever reaches it can use it, and can also stop it.
- **DEP-CLAMAV-01c** The signatures are on a volume (`clamav-data`), so a restart doesn't download them again. They aren't in the backup.
- **DEP-CLAMAV-01d** It must reach the internet, for `database.clamav.net`.
- **DEP-CLAMAV-01e** No app has it in `depends_on` (DEP-SCAN-03c).

## DEP-CLAMAV-02 Memory

- **DEP-CLAMAV-02a** ClamAV's makers advise [at least 3 GB, better 4](https://docs.clamav.net/manual/Installing/Docker.html): over 1.2 GB for the signatures, and up to twice as much for a short time each day,
  while the old and the new ones are both loaded.
- **DEP-CLAMAV-02b** We switch the second part off with `ConcurrentDatabaseReload no`. While new signatures are loaded, scans wait for some seconds. For us that costs nothing: a job is waiting, not a user.
- **DEP-CLAMAV-02c** `mem_limit` is 3 GB. It is a limit, not what it takes. In our test the container stayed below 2 GB, so a server needs about that much more than without the scanner. With less, Linux ends the largest program, and that
  may be the database.

## DEP-CLAMAV-03 Limits

ClamAV has limits of its own, and its answer for a file above one of them is **"clean"**, unless it is told otherwise.

| Setting | Value | Means |
|---|---|---|
| `StreamMaxLength` | 100 MB | The largest file it takes. Above it, the answer is an error |
| `MaxFileSize` | 100 MB | The same for a file inside an archive |
| `MaxScanSize` | 400 MB | How much is read from one upload, with everything unpacked |
| `AlertExceedsMax` | yes | Above a limit, the answer is "found: `Heuristics.Limits.Exceeded`", not "clean" |

- **DEP-CLAMAV-03a** The largest size limit of an upload (DEP-FILE-13a) is never above `StreamMaxLength`. Otherwise such a file stays `PENDING` for ever. Raise both together; 2 GB is
  the most that ClamAV can read.
- **DEP-CLAMAV-03b** It can't look into an archive or a document with a password, and calls it clean. A project where that matters sets `AlertEncrypted yes`, and tells its users.

## DEP-CLAMAV-04 The code

- **DEP-CLAMAV-04a** The class that asks ClamAV is our own, about a hundred lines. It sends `INSTREAM`, the parts with their length, and a zero at the end.
- **DEP-CLAMAV-04b** The file is sent as a stream, never loaded into memory first.
- **DEP-CLAMAV-04c** No answer for two minutes is an error. ClamAV may also close the connection before it has read everything, when the file is too large.

## DEP-CLAMAV-05 Old signatures

A scanner whose signatures stopped growing still answers "clean", every time. So the daily clean-up (DEP-FILE-12) asks for their date (`signaturesFrom`), and logs an error when they are older than
seven days.

*Checked with the image's version 1.5.5 and the settings above:*

- *A clean PDF, the EICAR text (whole and in two parts) and 90 MB of random data, which took 6 to 9 seconds. 130 MB gave an error, not "clean".*
- *A ZIP of 0.5 MB with 540 MB inside, and one with 25 ZIPs inside each other, were both found as `Heuristics.Limits.Exceeded`.*
- *The connection refused, and closed in the middle: an error each time.*
- *It was ready after 16 seconds, downloaded a month of new signatures and loaded them while running. ClamAV itself used 1 GB at most, the container 1.7 GB with the files that Linux keeps in memory.*
- *Not run: the ARM image, files with a password, and a week without new signatures.*
