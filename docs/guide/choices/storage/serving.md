# Storage: Showing Files

Part of [File storage](index.md). How a stored file reaches a user: saved, shown in the browser, or public for everybody.

## How it works

### Three kinds of links

| | Download | Show | Public |
|---|---|---|---|
| For | Any private file | A private photo or PDF | Logos, product photos |
| The browser | Saves it | Opens it | Opens it |
| Who can open it | Whoever has the link, for 5 minutes | The same | Everybody, for as long as it is published |
| Browsers and CDNs keep it | No | No: every link is different | Yes, for a year |
| Method | `downloadUrl` | `viewUrl` | `PublicFiles.url` |

```mermaid
flowchart TB
  file["A READY file"] --> everybody{"May everybody<br/>see it?"}
  everybody -->|yes| public["Publish a copy:<br/>permanent link"]
  everybody -->|no| safe{"A type that a browser<br/>can open safely?"}
  safe -->|"photo, PDF, video"| view["viewUrl: shown"]
  safe -->|"everything else"| download["downloadUrl: saved"]
```

### Why some types are never shown

A photo is only a picture. An HTML file is a program: the browser runs the scripts in it, and they may do what the page's address may do. If it came from
our app's address, it could act as the user who opened it. SVG looks like a picture, but it is such a page too.

Two walls protect against that, and we use both:

1. Only types that can't run anything are opened. All others are saved to the disk.
2. Files come from an address of their own, `files.example.com`, which has no login and no pages. Even a file that got through could do nothing there.

### Why public files are copies

A private file needs a new signature every five minutes. For a shop with a hundred photos on a page, that means a hundred new links for each visitor, and no
browser can keep a photo, because its address is new every time.

Public files have an address that never changes. They live in a **second bucket** that everybody may read. Publishing copies the file there, and taking it back
deletes the copy. The private bucket stays closed for everybody. No forgotten setting on a folder can open it.

## DEP-FILE-14 Shown or saved

- **DEP-FILE-14a** A file is saved (`Content-Disposition: attachment`), unless its type is in this list:

  | Shown | Types |
  |---|---|
  | Photos | JPEG, PNG, WebP, GIF, AVIF |
  | Documents | PDF |
  | Video and sound | MP4, MP3 |

  HTML, SVG and XML are never added. Neither is text: some browsers guess what is in it.
- **DEP-FILE-14b** The type in the answer is the one that was checked (SEC-IO-05b), and `X-Content-Type-Options: nosniff` stops the browser from guessing. A provider that doesn't
  send this header is fine, because its address isn't ours.
- **DEP-FILE-14c** Files have an address of their own, never the web app's. With `disk` the API sends them, and its pages have
  `Content-Security-Policy: default-src 'none'` (SEC-HTTP-03).
- **DEP-FILE-14d** A PDF opens in a new tab, with `rel="noopener"`. It can't be put inside our page: the headers forbid frames.
- **DEP-FILE-14e** The API gives out the link when the user clicks, not with every list. It works for five minutes, and a page stays open for longer.

## DEP-FILE-15 Public files

- **DEP-FILE-15a** A feature publishes a file on purpose, with `PublicFiles.publish`. Nothing is public because of its type or its folder, and only the types of DEP-FILE-14a
  can be. A photo is cleaned first (DEP-FILE-16).
- **DEP-FILE-15b** Everybody may read a public file, but nobody can list them.

  | `storage:` | Where the copies are | `PUBLIC_FILES_URL` |
  |---|---|---|
  | `seaweedfs` | The bucket `<S3_BUCKET>-public`, created by `storage-init` | `https://files.example.com/<S3_BUCKET>-public`, set by `guide update` |
  | `s3` | `S3_PUBLIC_BUCKET`, which you create and open for reading at the provider | The address that the provider gives it, or a domain of yours |
  | `disk` | `/data/files/public` | No setting: the API serves them at `GET /v1/public-files/{key}` |

- **DEP-FILE-15c** The answer has `Cache-Control: public, max-age=31536000, immutable`. That is safe because a key is never reused: a new logo has a new address.
- **DEP-FILE-15d** Public means public. After `unpublish` the link stops working, but a browser or CDN that has the file may show it for longer. A file that must be able to
  disappear at once stays private.
- **DEP-FILE-15e** The second bucket isn't in the backup. After a restore, the command `publish-files` publishes everything again that is marked public in the database.

## DEP-FILE-16 Photos are saved again

- **DEP-FILE-16a** The backend opens every photo and writes it as a new file. Phones put the place, the time and the device into a photo; none of that is kept, and neither is anything
  hidden behind the picture. The original isn't stored.
- **DEP-FILE-16b** It is turned the right way, and saved as WebP in three sizes: 2048, 1024 and 320 pixels for the longest side. A list shows the small one. Each size is a
  file with its own key and row.
- **DEP-FILE-16c** Photos are JPEG, PNG, WebP or AVIF. SVG isn't one. iPhones send HEIC only when the page asks for it: `accept="image/jpeg,image/png,image/webp"` makes them send a JPEG.
- **DEP-FILE-16d** They go through the backend as `multipart/form-data` (the gateway refuses anything else above 1 MB, SEC-IO-01d), up to 10 MB, never directly to the storage. More than 50 million pixels are refused before the photo is opened: a file of 1 MB can claim to be so
  large that opening it takes all the memory.
- **DEP-FILE-16e** A photo that was saved again is `READY` at once, without a scan. What a virus needs didn't survive.

The libraries are in [TECH-LIB-01](../../rules/tech-stack/libraries.md).

## Templates

[templates/nestjs/file-storage/](templates/nestjs/file-storage/public-files.ts): `content-disposition.ts` has the list of types, `public-files.ts` has an implementation for S3 and
one for the disk, and `photos/clean-photo.ts` saves a photo again.

*Checked with SeaweedFS 4.54, Caddy 2.11 with the generated Caddyfile, `sharp` 0.35 and the NestJS templates:*

- *`viewUrl` opened a PDF in Microsoft Edge through Caddy, with all our headers. Changing the type in the link gave 403, and `text/html` was refused by the code.*
- *A published photo had the cache header and no signature. Before `publish` and after `unpublish` its address gave 404, the private one gave 403, and both buckets refused to be listed.*
- *A photo with a camera name, a place and a rotation came out upright and without them. 81 million pixels in a file of 1 MB, an SVG and a PDF were refused.*
- *Not run: the download endpoints of `disk` in NestJS, a public bucket at a remote provider, other browsers, Pillow and Thumbnailator, and `publish-files` after a restore.*
