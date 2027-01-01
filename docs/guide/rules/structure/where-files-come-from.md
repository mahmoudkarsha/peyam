# Where the Files Come From

Part of [Structure](index.md).

## How it works

`project.yml` says what the project is made of. The `guide` tool reads it and writes the files that fit. Some are put together for this project, some are only copied, and some
are a start that the project fills in. After that they are normal files in git: a server or a CI needs no `guide` to use them.

```mermaid
flowchart LR
  project["project.yml<br/>apps, databases, choices"] --> guide["guide init<br/>guide update"]
  guide -->|"put together"| compose["Compose files, Caddyfile,<br/>Jenkinsfile, .env.example"]
  guide -->|"copied"| scripts["scripts/, docs/guide/"]
  guide -->|"a start"| start["README.md, docs/go-live.md,<br/>scripts/verify.sh"]
  you["You"] --> own["Code, own scripts,<br/>own settings"]
```

The tool remembers in `docs/guide/guide-lock.json` how it wrote each file. So at the next update it knows which ones are still as it left them, and which ones you changed.

## STR-FILE-01 Four kinds of files

| Kind | Which | `guide update` |
|---|---|---|
| **Put together** for the apps and databases in `project.yml` | The Compose files, `Caddyfile`, `Jenkinsfile`, `lefthook.yml`, `.env.example` | Writes them again, unless you changed them |
| **Copied**: the same text in every project. The choices only decide which ones a project gets | Most of `scripts/`, the images in `infra/docker/`, the pages in `docs/guide/`, tool configs | The same |
| **A start** that the project fills in | `README.md`, `CHANGELOG.md`, `docs/go-live.md`, `docs/runbooks/`, `scripts/verify.sh`, the workflows of GitHub and Forgejo | Never touches them again, also when you delete one |
| **Yours** | Code, `project.yml`, your own scripts and Compose files | Never touches them. In `AGENTS.md`, it changes only the marked block |

The copied scripts look for the apps when they run: `build.sh` builds every `Dockerfile` it finds in `apps/` and `infra/docker/`. A new app needs no change in them.

## STR-FILE-02 What happens to a file that you changed

`guide update` never overwrites it. It says `kept`, and from then on the file gets nothing new from the guide. `guide check` still looks at it.

| You want | Do this |
|---|---|
| To see what the guide would write today | `guide show infra/docker/compose.yml` |
| To take something new from it | Compare the two, and copy the lines |
| The guide's file back | Delete yours, and run `guide update` |

- **STR-FILE-02a** Files that the guide puts together MAY be changed: it can't know what is special about a project, such as a setting of its own or one more network.
- **STR-FILE-02b** Copied scripts SHOULD stay as they are. A fault in one is repaired in the guide, so every project gets the repair. What only this project needs is a script of its own.
- **STR-FILE-02c** Nothing in `docs/guide/` is changed in a project.

## STR-FILE-03 Where a service gets its settings from

The guide doesn't read the code. Each choice brings the settings that belong to it, and the guide writes them into the service in every Compose file:

| In `project.yml` | The backend gets |
|---|---|
| Every backend | `ENVIRONMENT`, `OTEL_SERVICE_NAME` |
| `database: postgres` | `DATABASE_URL`, with the login of the app. Only the job `migrate` gets the owner's |
| `database: redis`, `valkey` | `MEMORY_CACHE_URL`, `MEMORY_STORE_URL` |
| `storage: seaweedfs`, `s3` | `S3_ENDPOINT`, `S3_BUCKET` and its login |
| `authentication: in-backend` | The secret of the login, and the mail server |
| A web app | The backend gets the address of the web app, and the web app those of the backends. A web app never gets a password |

There are three kinds of values:

```yaml
S3_ENDPOINT: http://seaweedfs:8333      # the same everywhere, so it stands here
S3_SECRET_KEY: ${S3_SECRET_KEY:?}       # somebody must set it: without it, Compose doesn't start and says its name
MAX_ORDERS: ${MAX_ORDERS:-50}           # somebody may set it: without it, it is 50
```

On a developer's computer the values come from `.env`, and on a server from its environment variables ([DEP-SRV-05](../infrastructure/servers.md)). The guide writes every name with `:?` into
`.env.example`: with a value for the developer's computer, or as a comment when only a server needs it.

**A setting of your own** isn't in any choice, so you add it yourself, in four places: [DEP-SRV-05c](../infrastructure/servers.md) names them.

## STR-FILE-04 Every project has its own version of the guide

The tool is installed once on a computer, but each project keeps the rules it was written with. Their version is in `docs/guide/guide-lock.json`. A new version of the guide changes
nothing in a project until somebody runs `guide update` there.

```mermaid
flowchart TD
  check["guide check, guide show"] --> same{"Project and tool:<br/>same version?"}
  same -->|yes| run["The installed tool runs"]
  same -->|no| kept["The project's version runs.<br/>The first time, it is downloaded"]
  update["guide update"] --> newer{"Which one is newer?"}
  newer -->|the tool| news["Shows what is new,<br/>then writes the files"]
  newer -->|the project| stop["Stops: update the tool first"]
```

So a new version never fails a project that nobody changed, and two people with different tools get the same result.

**To update a project:**

1. Update the tool: `npm install --global @helpers/harness`.
2. On a branch, look first: `guide update --dry-run` shows what is new and which files change, and writes nothing.
3. Run `guide update`, and do what it lists under **You need to do**.
4. Run `guide check` and the tests, read the changes in git, and commit them together.

- **STR-FILE-04a** An update of the guide is a change of its own: one branch, with nothing else in it.
- **STR-FILE-04b** `guide-lock.json` is committed, and nobody edits its version by hand.
- **STR-FILE-04c** A project is updated with a released version. With an unreleased one, the lock would name a version with other rules.

| It says | Why | What to do |
|---|---|---|
| `This project uses guide 0.2.0 (you have 0.3.0)` | The tool is newer | Nothing, or update the project when you have time |
| `Update your tool first` | Somebody updated the project with a newer tool | Update yours |
| `The registry doesn't have this version` | It was never published | `guide update`, once |
| `The registry refused the login` | The token in the `.npmrc` of your home folder is missing or has expired | A new token (install) |

## The tool and the scripts

`guide` is a program in TypeScript that is installed once. It does what is difficult: reading and comparing files, menus, checks. The scripts in `scripts/` are bash, and each project has its
own copy. They call Docker, Git and the package manager. So a project can be built, started and released without the tool.
