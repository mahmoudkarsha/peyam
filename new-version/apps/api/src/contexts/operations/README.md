# operations

What we do ourselves for all customers, in the operations console.

It may ask every other area by its entry point, and none knows it ([the order](../../../docs/architecture.md#context-map)). It has no tables: what it changes belongs to the areas that it asks, or to `shared/operator-settings`.

## Glossary

| Word        | What it means here                                                          |
| ----------- | --------------------------------------------------------------------------- |
| Super admin | One of us. Sees who the customers are and what is set, never what they keep |
| Platform    | Everything together, across all customers                                   |
| Customer    | Who pays. Has one organization, or more when we allow it                    |

## Features

- [operator-settings](features/operator-settings/README.md): limits and the mail server.
- [customers](features/customers/README.md): customers with their first owner, and the switches.
- [plans-and-payments](features/plans-and-payments/README.md): plans, what each customer has, and payments.
- [customer-organizations](features/customer-organizations/README.md): suspending organizations, banning and signing out people, the overview.
- [jobs-and-reports](features/jobs-and-reports/README.md): the audit log of the platform, and failed jobs.

Every change and every read of a customer goes through `shared/console-log.ts`, which writes it to the audit log in the same transaction.
