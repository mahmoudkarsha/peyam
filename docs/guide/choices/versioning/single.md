# Versioning: one version

Part of [Versioning](index.md). The option `single`.

## REL-SINGLE-01 Everything has the global version

- **REL-SINGLE-01a** Every app and package in `project.yml` has the same version, the global one. The release commit
  changes it in all of their files ([REL-VER-05](../../rules/releases/versions.md)), also when an app didn't
  change.
- **REL-SINGLE-01b** The biggest change in any app decides the number (REL-VER-01).

## REL-SINGLE-02 Unchanged apps aren't sent out

An app that reaches users outside a server (an APK, a published library) is sent out only when something in it
changed; `publish.sh` compares each package with the release before. Its users then see numbers that skip, such as 1.4.0 and then 1.6.0. When that raises questions,
`manifest` fits better.
