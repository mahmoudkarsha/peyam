---
status: "accepted"
date: 2027-01-01
---

# More licenses are allowed

## Context and Problem Statement

The license check allows only the list of TECH-DEP-01. It stops at ten packages: the two fonts, the emails, the library that makes small pictures, and six that came in with other packages. May we use them?

## Considered Options

- Allow these licenses
- Replace the packages
- Ignore the packages one by one

## Decision Outcome

Chosen option: "Allow these licenses", because each of them lets us use and sell the software without publishing our own code, and SEC-DEP-04b asks for the license in the list, not for exceptions per package. Hevkar decided the same for the first four.

| License                                                 | Packages                                                               | What it asks for                                                                                                                                                                                                     |
| ------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BlueOak-1.0.0`                                         | `minimatch`, `graceful-fs`, `isexe`, `@isaacs/nonrecursive-glob-match` | Pass on the license, or a link to it                                                                                                                                                                                 |
| `MIT-0`                                                 | `nodemailer`                                                           | Nothing                                                                                                                                                                                                              |
| `CC-BY-4.0`                                             | `caniuse-lite`                                                         | Name the author where the data is passed on                                                                                                                                                                          |
| `(MIT OR CC0-1.0)`                                      | `type-fest`                                                            | We choose MIT                                                                                                                                                                                                        |
| `OFL-1.1`                                               | IBM Plex Sans, Noto Sans Arabic                                        | Keep the license beside the fonts, and never sell a font by itself                                                                                                                                                   |
| `LGPL-3.0-or-later`, and the same with `Apache-2.0 AND` | The part of `sharp` that reads pictures (libvips)                      | Whoever gets the program must be able to replace this library. It runs only on our server, as a file of its own that we didn't change. The guide names `sharp` for this (`docs/guide/rules/tech-stack/libraries.md`) |

### Consequences

- Good, because the check can pass, and a new license still stops it
- Bad, because a later package with one of these licenses comes in without a question. Two need a look then: `CC-BY-4.0`, because today nothing of it is in the finished apps, and `LGPL`, because it asks for more in a program that customers install, such as the phone app
- Trivy reads no licenses of the phone app's packages. Nobody has looked at them one by one

This is the developer's decision, not advice from a lawyer.
