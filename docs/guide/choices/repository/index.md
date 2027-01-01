# Repository

**Choice, per project.** Where the code is, for everybody who works on it. Settings in [`project.yml`](../../project-file.md): `repository:` and, with Forgejo, `standby:`.

| `repository` | Choose it when |
|---|---|
| [`github`](github.md) (default) | You don't want to run anything yourself |
| `forgejo` | The code should be on your own server. The same Forgejo can also build it, and keep its images and packages |

| `standby` | Choose it when |
|---|---|
| `none` (default) | A backup of Forgejo is enough, and a few hours without it do no harm |
| `github` | You want to go on working on the day your Forgejo is down |

## How it works

Every copy of a Git repository is complete: yours has all commits too. So what does a server add? It is the copy that **counts**. Everybody pushes to it, the CI builds what is there, and a release is a tag
that is there. Git calls such a copy a **remote**, and the main one `origin`.

A repository can have several remotes. That is useful for a standby, and dangerous when two of them count:

```mermaid
flowchart LR
  you["You"] -->|"git push"| origin["origin<br/>counts"]
  origin -->|"sends every push on"| standby["standby<br/>only receives"]
  you -.->|"never"| standby
```

If you pushed to both, one push would fail one day: no network, or a password that ended. From then on they are different, and nobody knows which one is right.

## REPO-01 One place counts

- **REPO-01a** Everybody pushes to one server, and it is the remote `origin`. CI, releases and issues belong to it.
- **REPO-01b** Another server gets its copy from the first one, never from people (standby).
- **REPO-01c** `main` and the version tags are protected there: the server refuses what [GIT-SAFE-01](../../rules/git/branches.md) forbids. Each option says how.
- **REPO-01d** The repository is private, unless the project is open source.

## REPO-02 Moving to another place

1. Look for secrets in the whole history before it goes to a new company or server: `gitleaks git --redact .` ([SEC-SECRET](../../rules/security/secrets.md)).
1. Create an **empty** repository there: no README, no license.
1. Send everything:

   ```bash
   git fetch --prune --tags origin
   git remote rename origin old
   git remote set-head old --delete
   git remote add origin git@git.example.com:acme/shop.git
   git push origin 'refs/remotes/old/*:refs/heads/*'
   git push origin --tags
   ```

1. Protect `main` and the tags (REPO-01c), and give the CI its logins.
1. Make the old one read-only, so nobody pushes there by habit: **Archive** on GitHub and on Forgejo.

Issues and pull requests don't come along with Git. Forgejo's **New migration** copies them from GitHub too, when you start with an empty place there.

## Enforcement

`guide check` fails when the choices don't go together: GitHub Actions needs `repository: github`, and Forgejo Actions needs `repository: forgejo`. The rest is a setting on the server, which the tool
can't see.
