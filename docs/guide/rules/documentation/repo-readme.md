# Repo README

Part of [Documentation](index.md).

The repo README is the front door: what this is, how to start it, where everything else is. It
follows the [Standard Readme](https://github.com/RichardLitt/standard-readme) specification, like
every other README in the project ([app and package READMEs](app-and-package-readmes.md)), and stays short: full setup lives in
`docs/getting-started.md`.

## DOC-REPO-01 A Standard Readme built from the template

The repo `README.md` MUST be copied from [templates/repo-README.md](../../../../README.md) and
filled in. It has these sections, in this order:

| Section | Status | What goes in it |
|---|---|---|
| `# <Project name>` | Required | The project name; if it differs from the repository name, add the repository name in italics: `# Shop _(shop-platform)_` |
| Short description | Required | One line under the title, under 120 characters, identical to the repository's description on GitHub or Forgejo |
| `## Table of Contents` | Required for READMEs of 100+ lines | Links to every `##` section |
| `## Install` | Required | Code block: clone and install, for someone who already has the tools; then a link to `docs/getting-started.md` |
| `## Usage` | Required | Code block: at most 5 commands that start the project, then where it runs (URLs, ports) |
| `## Structure` | Required | The top-level folders, one line each |
| `## Documentation` | Required | Links to the project docs |
| `## Contributing` | Required | Where to ask questions, whether PRs are accepted, contribution rules |
| `## License` | Required, always last | SPDX identifier and owner, or `UNLICENSED` |

- `## Structure` and `## Documentation` are our names for Standard Readme "extra sections".
- Other optional Standard Readme sections (`## Background`, `## Security`, `## API`,
  `## Maintainers`, `## Thanks`) MAY be used in the positions the spec gives them.
- Badges (CI status, latest release) MAY go between the title and the short description.

## DOC-REPO-02 Short

The README SHOULD fit on two screens (about 80 lines). Anything longer belongs in `docs/`.

## DOC-REPO-03 Setup lives in getting-started

`## Install` MUST link to `docs/getting-started.md`, and that file MUST exist. Tool installation
and versions, environment variables, troubleshooting and the full test commands go there, not in
the README.

## DOC-REPO-04 The short description matches everywhere

The short description MUST be identical to the repository's description on GitHub or Forgejo and, if the root has
one, to the `description` field of the root `package.json`, `pyproject.toml` or `pubspec.yaml`.
The CI script checks the package file; that description is checked in review.
