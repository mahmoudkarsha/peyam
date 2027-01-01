# Going live

Part of [Running in production](index.md).

## How it works

An app can work perfectly on staging and still not be ready for real people. What is missing then is never in the code: nobody tried to restore a backup, the alert goes
to an address that nobody reads, or the only copy of a password is on the server. These things cost an hour before the first day, and a customer afterwards.

So every production project has one list, `docs/go-live.md`. `guide init` writes it, with only the lines that fit the project's choices: no line about payments in a project
that takes no money.

```mermaid
flowchart LR
  init["guide init<br/>writes the list"] --> zero["0.x runs in production,<br/>nobody uses it yet"]
  zero --> tick["Do each line, tick it"]
  tick --> one["All ticked:<br/>release 1.0.0"]
  one --> people["Real people"]
```

Most lines can only be tried on the real server. That is what the versions below `1.0.0` are for: the project already runs in production, but without users. With
`1.0.0`, real people come (REL-VER-02).

## PROD-LIVE-01 Every project has the list

- **PROD-LIVE-01a** A production project with an app that people use (`backend`, `web`, `mobile` or `docs-site`) MUST have `docs/go-live.md`. A library, a command-line tool or
  a [prototype](../../choices/tier/index.md) needs none.
- **PROD-LIVE-01b** The tool creates it once and never changes it again, because the ticks are yours.
- **PROD-LIVE-01c** Each line says what to check and how, and links its rule. You may add lines of your own.

## PROD-LIVE-02 Real people wait until everything is ticked

- **PROD-LIVE-02a** `1.0.0` MUST NOT be released while a line is open.
- **PROD-LIVE-02b** A line is ticked by whoever **did** it, on the real server. "It should work" is an open line.
- **PROD-LIVE-02c** A line that doesn't fit is deleted, and the commit says why. So nobody asks again a year later.
- **PROD-LIVE-02d** An agent may do many of the lines and suggest the tick. The owner does the ones with money, passwords and messages to people, and
  decides when the project goes live.

## PROD-LIVE-03 What is on it

| Part | Is there with | For example |
|---|---|---|
| Nothing important is only on the server | A server | Settings, images and logins are elsewhere ([PROD-LOST-01](lost-server.md)). The new server was practised |
| The data can come back | A database or files | A restore from the copy outside the server |
| Somebody hears about trouble | A deployment | The check from outside reached a phone |
| The addresses work | A deployment | HTTPS, and a certificate that renews itself |
| Only the right people get in | A backend | The first admin, a limit for guessing passwords |
| Money | Payments | A real payment, paid back afterwards |
| The phone app | A mobile app | The signing key has a backup |
| A bad day was tried | A deployment | Going back a version, memory limits under load |
| People | Always | The privacy page, and no test data |

## PROD-LIVE-04 When a choice changes later

The list and the runbooks don't follow `project.yml` by themselves. After a new choice, such as payments, let the tool write the file once more and take what is new:

1. Delete the file, and its line in `docs/guide/guide-lock.json`.
2. Run `guide update`. The file is new again, for today's choices.
3. In `git diff`, bring your own ticks and changes back, and keep the new lines.

This works the same for [production-down.md](production-down.md) and [server-lost.md](lost-server.md).

## PROD-LIVE-05 Enforced in CI

`guide check` fails when `docs/go-live.md` is missing, and from version `1.0.0` in `CHANGELOG.md` on also while a line is open. Before that, open lines are normal and it says
nothing. Whether a ticked line is true, it can't know.

*Checked on 2026-12-25: the tool writes the list for every combination of choices, without a line for something that wasn't chosen, and `guide update` doesn't touch it again. The restore, going back a version and
the practice of a new server were tried on local Docker, as [production-down.md](production-down.md) and [lost-server.md](lost-server.md) say.*

*Not tried: the other lines, on a real project that goes live.*

## Templates

| File | Becomes |
|---|---|
| [go-live.md](../../../go-live.md) | `docs/go-live.md` |

The parts between `when` and `end` in it are kept only when the condition is true. It is written as in `choices.yml`.
