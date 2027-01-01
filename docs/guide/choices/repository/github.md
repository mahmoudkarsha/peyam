# Repository: GitHub

Part of [Repository](index.md). The option `github`.

## REPO-GITHUB-01 Protecting `main` and the tags

GitHub does it with a **ruleset**: **Settings → Rules → Rulesets**. Make two, both *Active*:

| Ruleset | Target | Rules |
|---|---|---|
| Branch | Default branch | *Restrict deletions*, *Block force pushes* |
| Tag | `v*` | *Restrict updates*, *Restrict deletions*, *Block force pushes* |

- **REPO-GITHUB-01a** A project whose plan has rulesets MUST have both. They are free for public repos. A private repo needs a paid plan (GitHub Pro or Team). Without one, GIT-SAFE-01 is only an agreement.
- **REPO-GITHUB-01b** *Require a pull request* stays off as long as one person merges locally (QUAL-REV-04). When a team joins (QUAL-REV-05), it is switched on, with *Squash* as the only way to merge.

## What fits with it

| Choice | Option | Because |
|---|---|---|
| `ci` | `github-actions` | It is on the same site, and there is no server to look after |
| `registry` | `ghcr` | A run may push without a login of its own |
| `package-registry` | `github-packages` | The same |

None of them is needed: Jenkins and your own registry work with GitHub as well.
