# Design

How code is designed inside every app, whatever its architecture. The architecture and the domain
model style are choices: [architecture](../../choices/architecture/index.md) and
[domain](../../choices/domain/index.md).

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Design principles](principles.md) | SOLID, composition, KISS/YAGNI, DRY, Demeter, immutability, dependency injection, anti-patterns | DES-PRIN-* |
| 2 | [Error handling](error-handling.md) | Exceptions, the error catalog `contracts/errors.yaml`, Problem Details | DES-ERR-* |
| 3 | [Calls to other systems](calls-to-other-systems.md) | Timeouts, trying again, limits, and what happens when the other side is down | DES-CALL-* |
| 4 | [Email](email.md) | SMTP, the settings, nobody waits, links are secrets, a mail catcher, SPF and DKIM | DES-MAIL-* |

## Templates

| File | Copied to | Rules |
|---|---|---|
| [nestjs/email/](templates/nestjs/email/smtp-email-sender.ts) | `src/shared/email/` | DES-MAIL-01, 02, 05 |

## Enforcement

Principles and patterns are checked in review (QUAL-REV-03), where rule IDs can be cited.
