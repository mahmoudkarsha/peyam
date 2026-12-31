# Storage: SeaweedFS

Part of [File storage](../index.md), whose rules apply first. The option `seaweedfs`.

## DEP-FILE-04 `seaweedfs`

- **DEP-FILE-04a** `infra/docker/seaweedfs/` holds the Dockerfile and two scripts, copied from
  [templates/docker/seaweedfs/](../../../../../infra/docker/seaweedfs/Dockerfile). `guide update` writes the
  services into the Compose files (DEP-LOCAL-09).
- **DEP-FILE-04b** A one-shot `storage-init` service creates two buckets: `S3_BUCKET`, which is private, and `<S3_BUCKET>-public` for public files
  (DEP-FILE-15). Apps wait for it like they wait for `migrate`.
- **DEP-FILE-04c** Browsers reach files through Caddy, on a domain of their own (`files.example.com`). `guide update` writes this part of the Caddyfile. Only three things
  pass, and SeaweedFS checks the signatures itself:

  | Request | Needs |
  |---|---|
  | `GET`, `HEAD` on the private bucket | A signed link |
  | `GET`, `HEAD` on the public bucket | Nothing. Listing it is refused |
  | `PUT` below `incoming/`, and the question before it (`OPTIONS`) | A signed link for this key, type and size |

  Everything else is answered with `404`.

- **DEP-FILE-04d** The app has two addresses for the same storage: `S3_ENDPOINT`
  (`http://seaweedfs:8333`) for its own reads and writes, and `S3_PUBLIC_ENDPOINT`
  (`https://files.example.com`) for signing links. The host name is part of the signature, so a link
  signed for the internal address fails in a browser.

- **DEP-FILE-04e** The scan (SEC-DEP-02) may find problems inside SeaweedFS's own program, which only
  a newer SeaweedFS fixes. Update the pinned version when there is one; until then, add an exception
  with an end date (SEC-DEP-05).
- **DEP-FILE-04f** SeaweedFS is four programs in one, and only the S3 part asks for a login. The other three would give every file to anybody in the network. So they listen only inside the container
  (`-ip.bind=127.0.0.1`), and `storage-init`, which needs them, shares its network. The S3 part has a second port for gRPC, 18333, that can't be closed alone. We don't use it, and Caddy has no route to it.

## Templates

| File | Copied to | Rules |
|---|---|---|
| [docker/seaweedfs/](../../../../../infra/docker/seaweedfs/Dockerfile) | `infra/docker/seaweedfs/` | DEP-FILE-04 |
