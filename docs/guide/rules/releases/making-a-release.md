# Making a release

Part of [Releases](index.md).

## REL-MAKE-01 The owner decides when

- **REL-MAKE-01a** A release is made when the owner asks for one, not on every merge.
- **REL-MAKE-01b** Only finished work is merged into `main`, because a release takes everything that is on it.
  A big change is merged in parts that each work on their own, or stays invisible to users until it is done.

## REL-MAKE-02 The steps

| # | Step | Who |
|---|---|---|
| 1 | Look at what is new, and suggest the number (REL-VER-03) | Agent |
| 2 | Confirm the number | **Owner** |
| 3 | Make the release commit, merge it into `main` and push | Agent |
| 4 | Build and test it | CI |
| 5 | Check it on staging | **Owner** |
| 6 | Tag that commit, and push the tag | Agent, when the owner says so |
| 7 | Add the version to the images, and publish libraries | CI |
| 8 | Deploy each app that changed, as its [deployment](../../choices/deployment/index.md) option says | **Owner** |

What is new since the last release (step 1):

```bash
git log "$(git describe --tags --abbrev=0)"..main --oneline
```

Every line is one issue, and starts with its type (GIT-MSG-02). Before the first release there is no tag yet, and the command
fails: use `git log --oneline main`.

The release commit (step 3) is made on a branch `release/1.5.0` and changes only this:

- in `CHANGELOG.md`, `## [Unreleased]` becomes `## [1.5.0] - <today>`, and an empty `## [Unreleased]` is added
  above it;
- the version in the apps' own files (REL-VER-05), as the project's
  [versioning](../../choices/versioning/index.md) option says.

`guide check --only project` says when a file was forgotten. The commit's message is
`chore(release): 1.5.0`.

The tag (step 6):

```bash
git tag --annotate v1.5.0 --message "1.5.0" <release commit>
git push origin v1.5.0
```

### One image, three names

The same image gets its names one after the other. Nothing is built in between:

```mermaid
flowchart LR
  merge["Release commit<br/>on main"] -->|"CI builds"| sha["api:3f2a91c04b7d<br/>api:latest"]
  sha -->|"staging<br/>IMAGE_TAG=latest"| checked["Checked"]
  checked --> git["Git tag v1.5.0"]
  git -->|"CI: tag-images.sh"| version["api:1.5.0"]
  version -->|"production<br/>IMAGE_TAG=1.5.0"| live["Live"]
```

Two names are easy to mix up:

| | The git tag | `IMAGE_TAG` |
|---|---|---|
| What it says | This commit is version 1.5.0 | Which images a server starts |
| Example | `v1.5.0`, **with** a v | `1.5.0`, **without** a v. Or a commit, or `latest` |
| Who sets it | Whoever makes the release (step 6) | The owner, on each server (step 8) |
| Who reads it | The CI. It is called `TAG_NAME` in Jenkins, `GITHUB_REF_NAME` in GitHub Actions and `FORGEJO_REF_NAME` in Forgejo Actions | The Compose files |

With `IMAGE_TAG=v1.5.0`, the server finds no image: `tag-images.sh` takes the v away.

## REL-MAKE-03 The tag comes last

- **REL-MAKE-03a** A commit gets its tag only after CI passed on it and staging was checked. When something is
  wrong, it is repaired on `main` first, and a later commit gets the tag. The number wasn't used yet, so it
  stays the same.
- **REL-MAKE-03b** Nothing is built again for a tag. The image of that commit gets the version as a second name
  ([DEP-IMG-03](../images/index.md)).
- **REL-MAKE-03c** Apps that are only files (Cloudflare, GitHub Pages) have no image. They are built from the tagged
  commit when they are deployed, with the packages that its lockfile names.
- **REL-MAKE-03d** Without a CI server (`ci: local`), the owner or agent does steps 4 and 7 with one script:
  `scripts/release.sh`, and then `scripts/release.sh v1.5.0`.
- **REL-MAKE-03e** A mobile app isn't deployed: at step 8, it goes to its users as its
  [distribution](../../choices/distribution/index.md) option says.

## REL-MAKE-04 An urgent fix is a normal release

A serious problem in production goes the same way as everything else, only faster:

1. **Roll back first**, so users stop being affected ([DEP-ROLL-03](rollback.md)).
2. Fix it on a branch, with a test that fails without the fix. Merge it.
3. Release it as the next patch (`1.5.1`).

There are no hotfix or release branches that live next to `main`. They have to be kept the same as `main` by hand,
and a fix that is forgotten in one of them comes back later. When `main` has something that may not go out yet,
revert that first, and merge it again after the release.
