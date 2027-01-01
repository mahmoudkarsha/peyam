# Newstarters Talk

Chat, voice and video calls for organizations.

## Install

```bash
pnpm install
```

Full setup: [docs/getting-started.md](docs/getting-started.md)

## Usage

```bash
scripts/dev-up.sh                                             # the databases, the file storage and the mail catcher
pnpm build
scripts/with-env.sh --owner api pnpm --dir apps/api migrate
scripts/with-env.sh api pnpm --dir apps/api dev               # http://localhost:3000
```

The whole project from its images, as on a server: `scripts/build.sh`, then `scripts/up.sh calls` ([more](infra/README.md)).

## Structure

```
apps/        what runs: the API, the web app, the operations console and the phone app
packages/    what the apps share
contracts/   what the API promises
infra/       the local stack, the servers, the backups
scripts/     what people and CI start
docs/        how it is built, and the guide that it follows
```

## Documentation

| Doc                                        | What it covers                            |
| ------------------------------------------ | ----------------------------------------- |
| [Getting started](docs/getting-started.md) | Tools, setup, running and testing locally |
| [Architecture](docs/architecture.md)       | How the system is built and why           |
| [Decisions](docs/adr/)                     | Architecture Decision Records             |
| [Personal data](docs/personal-data.md)     | What we hold about people, and how long   |
| [The move](docs/migration/plan.md)         | From the old version to this one          |
| [Runbooks](docs/runbooks/)                 | What to do when something breaks          |
| [Infrastructure](infra/README.md)          | Local stack, servers, releases, backups   |

## Contributing

One branch for each change, and [conventional commits](docs/guide/rules/git/index.md). Ask in an issue first when a change is large.

## License

UNLICENSED: private code
