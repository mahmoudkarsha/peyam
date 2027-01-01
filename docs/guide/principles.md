# Core Principles

The eight beliefs behind every rule in this guide. Read them first. They explain why the rules are as they are, and they help
to decide when no rule fits.

## How to use them

- **A rule always wins over a principle.** The rules are these principles, already worked out for one situation. Don't use a
  principle to get around a rule: breaking a rule needs an ADR, and the ADR can name the principle behind it.
- **Use them when no rule fits,** or when two solutions look equally good.
- **The order matters.** When two principles ask for different things, the one higher in the list wins.
- **When it still isn't clear, ask the owner,** with a recommendation and the principle it rests on.

| # | Principle | In one line |
|---|---|---|
| 1 | [Protect people's data first](#1-protect-peoples-data-first) | Code can be written again. Lost or leaked data can't be taken back |
| 2 | [The owner decides, the agent prepares](#2-the-owner-decides-the-agent-prepares) | Suggest, build and test freely. Merge, release and delete only with a yes |
| 3 | [Simple before clever](#3-simple-before-clever) | Build what is needed today |
| 4 | [Use the standard](#4-use-the-standard) | Look for the known solution before inventing one |
| 5 | [Say it once](#5-say-it-once) | Every fact has one home |
| 6 | [Let a program check it](#6-let-a-program-check-it) | People review what needs judgement |
| 7 | [Make it easy to undo](#7-make-it-easy-to-undo) | Every step has a way back |
| 8 | [Write for the next reader](#8-write-for-the-next-reader) | The next reader knows nothing about today |

## 1. Protect people's data first

A bug costs an afternoon. A customer's lost orders, or addresses that leaked, cost trust, and no later release repairs that. So
data comes before speed, before comfort, and before every other principle here.

You see it in: [backups](rules/backups/index.md) that are restored to prove they work, [secrets](rules/security/secrets.md) that
never enter git, logs [without personal data](rules/security/personal-data.md).

> **Situation:** an import fails halfway because of one strange customer record.
>
> ❌ Log the whole record, so the problem is easy to find.\
> ✅ Log the record's ID and the name of the field that is wrong.

## 2. The owner decides, the agent prepares

An AI agent works fast, and that includes its mistakes. So it does all the work that can be looked at first: it explores, suggests,
writes, tests. A step that others will notice, or that can't be taken back, waits for the owner's yes: merging, releasing, deleting,
sending something out. A yes counts for what was asked, not for the next step.

You see it in: [code review](rules/code-quality/code-review.md), [version numbers](rules/releases/versions.md) that the agent suggests
and the owner picks.

> **Situation:** while fixing a bug, an agent finds an old table that nothing seems to use.
>
> ❌ Remove it in the same change, because it is tidier.\
> ✅ Fix the bug, and tell the owner about the table, with what was checked.

## 3. Simple before clever

Every layer, service, library and setting has to be understood, updated and repaired by somebody, for years. So it has to solve a
problem that exists today. "We may need it later" isn't one: later, you will know better what is needed. Simple doesn't mean
careless: tests, error handling and backups stay.

You see it in: a [prototype](choices/tier/index.md) that needs far fewer rules, and [architectures](choices/architecture/index.md) that
start with the smallest one that fits.

> **Situation:** an app sends one email after an order.
>
> ❌ Set up a message broker and a mail service, ready for growth.\
> ✅ Send it from the app, behind an interface that can be replaced.

## 4. Use the standard

A standard was already argued about, tested and documented by more people than any project has. New people know it, tools support
it, and AI agents were trained on it. An invention needs an explanation every time.

It stands below *simple* on purpose. A standard for a problem that you don't have is still too much: that a large company uses a tool is
no reason to use it.

You see it in: [Semantic Versioning](rules/releases/versions.md), [Conventional Commits](rules/git/commit-messages.md), OpenAPI,
OpenTelemetry. [References](references.md) lists all of them.

> **Situation:** an API has to report errors.
>
> ❌ Design a JSON format that looks just right for this project.\
> ✅ Use Problem Details (RFC 9457), which clients and frameworks already know.

## 5. Say it once

When a fact stands in two places, one of them will be wrong some day, and nobody knows which. So every fact has one home. The
others link to it, or are generated from it.

This is about **facts**, not about lines that look alike. Two pieces of code that are the same today but change for different
reasons may stay separate.

You see it in: the choices in [`project.yml`](project-file.md), error codes in [`contracts/errors.yaml`](rules/design/error-handling.md),
API clients [generated from the spec](rules/api/index.md).

> **Situation:** the frontend needs to know the maximum length of an order note.
>
> ❌ Write `500` in the frontend too.\
> ✅ Put it in the API's spec, and take it from the generated client.

## 6. Let a program check it

A program checks everything, every time, without getting tired. A person who looks for missing commas doesn't see the wrong
calculation. So what a tool can check is checked by a tool, as early as possible: in the editor, in the hook, in `guide check`.
Review is for what needs judgement: is it the right solution, is it clear, does it do what was asked?

You see it in: [linters and limits](rules/code-quality/index.md), the [checks of this guide](project-file.md#enforcement).

> **Situation:** the same mistake is found in review for the third time.
>
> ❌ Write a longer explanation in the review.\
> ✅ Add a lint rule or a test that finds it.

## 7. Make it easy to undo

Mistakes will happen, whatever is checked. What matters is how long they last. A small change with a way back can be made with
confidence, and at any time. A big change without one needs a free weekend and luck.

You see it in: [one commit per issue](rules/git/branches.md), images that stay available for a
[rollback](rules/releases/rollback.md), [migrations](rules/migrations/index.md) that the previous version still works with.

> **Situation:** a column gets a better name.
>
> ❌ Rename it, and release the new code at the same moment.\
> ✅ Add the new column, switch to it step by step, and remove the old one when no version uses it any more.

## 8. Write for the next reader

Code is written once and read many times. The next reader wasn't there today: a colleague, you in a year, or an agent that starts every
time with an empty memory. Names, structure and tests tell them *what* the code does. Only words can tell them *why*, so write that down
where they will look.

You see it in: [names](rules/naming/index.md) that say what a thing is, short files, [decisions](rules/documentation/index.md) with
their reasons.

> **Situation:** a retry waits exactly 65 seconds.
>
> ❌ `// wait 65 seconds`\
> ✅ `// The bank blocks us for a minute after a failed call`
