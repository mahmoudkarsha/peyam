# Versioning

Part of [API and Contracts](index.md).

## API-VER-01 The major version is in the URL

Every path starts with the major version: `/v1/orders`. A new major version (`/v2`) exists only for
breaking changes. Minor changes never change the URL; they change `info.version` in the spec.

## API-VER-02 What is breaking

| Breaking (needs `/v2`) | Not breaking |
|---|---|
| Removing or renaming an endpoint, field or enum value | Adding an endpoint |
| Making an optional request field required | Adding an optional request field |
| Changing a field's type or format | Adding a response field |
| Adding a required request field | Adding an error code to an operation's list |
| Changing what a status or error code means (DES-ERR-03c) | Making a required request field optional |

Clients MUST ignore response fields they don't know, so adding fields stays safe.

## API-VER-03 The check

`oasdiff breaking` compares each spec with the **last release** and fails on any breaking change (API-CHK-03). A breaking change
goes to a new version of the API instead.

- **API-VER-03a** Not with `main`: something that was merged yesterday and never released has no clients, so it may still change.
- **API-VER-03b** Before the project's version `1.0.0`, breaking changes are shown but don't fail (REL-VER-02a). The clients are
  the project's own, and change in the same release.
- **API-VER-03c** From `1.0.0` on, the check isn't skipped.

## API-VER-04 Old versions are retired slowly

- **API-VER-04a** The old version keeps working for at least 6 months after the new one ships.
- **API-VER-04b** Its responses carry a `Deprecation` header (RFC 9745) from the day the new version
  ships, and a `Sunset` header (RFC 8594) with the date it will be removed.
- **API-VER-04c** Its operations are marked `deprecated: true` in the spec, and the public docs
  say what to use instead.
- **API-VER-04d** Removing it is a release note (rules/releases).
