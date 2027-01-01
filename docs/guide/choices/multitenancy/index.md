# Multitenancy

**Choice, per project with a login.** How the data of several customers is kept apart. Setting: `multitenancy:` in
[`project.yml`](../../project-file.md). Default: `none`.

## How it works

### One app, many companies

Acme and Globex both use our app. Each has its own people, orders and invoices, and neither may ever see anything of the other. Each of them
is an **organization**. The common word for this is *multitenancy*: many tenants in one building.

Three words that are easy to mix up:

| Word | Is | Example |
|---|---|---|
| Customer | The company that pays. It has one or more organizations | Acme Holding |
| Organization | A closed space with its own data and members | Acme Berlin, Acme Paris |
| User | A person. They can be a member of several organizations | Sara |

### The mistake it protects against

The dangerous mistake is small. Somebody writes `select * from orders where status = 'open'` and forgets `and organization_id = …`. It works in every
test with one customer. In production it shows Acme the orders of Globex.

People and AI agents will forget it one day. So the rule of this page is: **forgetting it gives an error or nothing, never somebody else's data.**
The options differ in who makes sure of that.

```mermaid
flowchart TB
  subgraph shared["shared-tables"]
    s1["One table, a column says whose row it is.<br/>Postgres hides the other rows"]
  end
  subgraph schema["schema-per-organization"]
    s2["One database, a schema for each.<br/>A role opens only one"]
  end
  subgraph database["database-per-organization"]
    s3["One server, a database for each"]
  end
  subgraph deployment["deployment-per-organization"]
    s4["Everything for each: app, database, address"]
  end
  shared --> schema --> database --> deployment
```

From left to right, the customers are further apart, and each new customer costs more.

### The options

| `multitenancy:` | Good for | A new customer | A migration | Restore one customer |
|---|---|---|---|---|
| `none` | One company, or people who use the app for themselves | | | |
| [`shared-tables`](shared-tables.md) | Most SaaS products, from 1 to very many customers | A row | Once | By hand, row by row |
| `schema-per-organization` | Up to a few hundred, that want to be apart | A schema and a role | For each | By hand |
| `database-per-organization` | Up to a few hundred large ones, or restoring one alone | A database | For each | One command |
| `deployment-per-organization` | A few, with their own server, address or country | A deployment | For each | One command |

**When in doubt: `shared-tables`.** It is what most SaaS products use, and Postgres does the guarding. The next two need `postgres`. The numbers are our
opinion, not a limit of Postgres.

## TENANT-01 The project declares it

- **TENANT-01a** `project.yml` says which option the project uses, and it is decided before the first table. Changing it later means moving all data.
- **TENANT-01b** One project has one option. Selling a customer their own installation of a `shared-tables` product needs no other option: it is a second
  deployment of the same app with one organization in it.

## TENANT-02 The word is `organization`

In code, tables, the API and logs: `organization`, `organization_id`. Not `tenant`, `workspace`, `account` or `company`
([STYLE-NAME-10](../../rules/naming/naming.md)). The app may call it something else on the screen.

## TENANT-03 The session says which organization, never the request

- **TENANT-03a** Better Auth's [organization plugin](https://www.better-auth.com/docs/plugins/organization) keeps organizations, members and
  invitations. The session has the active one (`activeOrganizationId`), and Better Auth lets a user choose only an organization they are a member of.
- **TENANT-03b** With a login service, the token has it as `organization` ([AUTHZ-CUST-03](../authorization/custom-roles.md)).
- **TENANT-03c** No endpoint takes an `organization_id` from the address, the body or a header. One that needs another organization changes the active
  one first.
- **TENANT-03d** Every request checks that the user is still a member. Someone who was removed is out at once: the session still names the organization, but the
  request gets none, and endpoints with customers' data answer `403` with `NO_ORGANIZATION`, also those for every user.
- **TENANT-03e** Roles belong to the membership, not to the person: an owner at Acme can be a plain member at Globex. So with `authorization: roles`, the
  permissions also come from `members`, as in [custom roles](../authorization/custom-roles.md), only without the part for roles that customers make.

`deployment-per-organization` doesn't need this rule: everybody in it belongs to the same organization.

## TENANT-04 Every piece of work is for one organization

- **TENANT-04a** Work on customers' data is done in `uow.runFor(user.organizationId, work)` ([TECH-DATA-06](../../rules/tech-stack/data-access.md)). Reading goes through it
  too. In `uow.run(work)`, without an organization, the database refuses every table with customers' data. That one is for the login, customers and settings.
- **TENANT-04b** A message has `organizationid`, and a job in the database `organizationId` in its data. The receiver works in `runFor` with it.
- **TENANT-04c** Work for all customers, such as a nightly report, is a loop with one `runFor` for each. One customer's error doesn't stop the others.
- **TENANT-04d** No login of the app sees everything. Only the backup can read all rows.

## TENANT-05 Outside the database too

| Where | How |
|---|---|
| Cache, counters, locks | After the app's name comes the organization: `api:org:<id>:…` (DATA-MEM) |
| Uploaded files | The key starts with it: `organizations/<id>/…` (`newFileKey(organizationId)`). The backend checks it before giving out a link |
| Search, vectors, graphs | The organization is a filter in the query itself ([other databases](other-databases.md)) |
| Logs and traces | Every line has `organization_id`. It is not a label of metrics: too many values |
| Emails and exports | Made inside the `runFor` of one organization |

## TENANT-06 A test with two customers

- **TENANT-06a** Integration tests always have two organizations, each with data. The test of [AUTHZ-06](../authorization/index.md), where another
  user gets `404`, has a user of the other one.
- **TENANT-06b** They connect with the app's login, never as the owner or administrator. Those may see more, and the test would prove nothing.

## TENANT-07 When a customer leaves

- **TENANT-07a** There is a tested way to export and to delete everything of one organization: rows, files, cache and search. The backups forget it when
  they expire ([SEC-PII-05](../../rules/security/personal-data.md)).
- **TENANT-07b** Deleting starts with switching the organization off. The data goes 30 days later, or when the contract says so.

## TENANT-08 Nobody holds up the others

All organizations share the places where work is done: the receivers of jobs, a service that converts files, the calls to a slow provider. When Acme uploads 500 long
documents, they take every place, and the one small document of Globex waits for hours. Nothing is broken, and still the app doesn't work for Globex.

```mermaid
flowchart LR
  acme["Acme: 500 documents"] --> line["Waiting"]
  globex["Globex: 1 document"] --> line
  line -->|"at most half of the places"| a["Acme, Acme"]
  line -->|"the next free place"| g["Globex"]
```

- **TENANT-08a** Work that takes longer than a few seconds has a limit for **one organization**: at most half of the places. It is counted where the work is done.
- **TENANT-08b** What is over the limit **waits**, and the work of others goes first. It isn't refused, isn't lost, takes no place while it waits, and doesn't count as a failure
  (ASYNC-FAIL-01).
- **TENANT-08c** How much an organization may have waiting has a limit too, far above normal use. Beyond it, a new request gets `429` with a code of its own, such as `TOO_MANY_DOCUMENTS`.
- **TENANT-08d** A test sends many slow pieces of work for one organization and then one for another, and expects that the second one starts before the first ones are done.

| `async.jobs` | How |
|---|---|
| `database`, NestJS | pg-boss counts them: `group: { id: organizationId }` and `groupConcurrency` (ASYNC-DB-01c) |
| `database`, FastAPI | Procrastinate has only "one at a time": `lock=organization_id` for the job |
| `database`, Spring Boot | db-scheduler has nothing for it: the handler counts, and gives the job a later time when the limit is reached |
| [`redis`](../async/jobs/redis.md) | The template counts them, in each copy of the app (ASYNC-REDIS-03f) |
| `rabbitmq` | Nothing. Long work for organizations goes through `database` or `redis` instead |

**The price:** while only one organization has work, half of the places stay empty. That is why the limit is half and not one.

*Tried (2026-12-26) with 60 jobs of 0.3 seconds for one organization, then one for another, and four places. Before: the other one began after 4.6 seconds with BullMQ 6.9 and after 8.3 with pg-boss
12.43. With the limit: after 0.3 and 1.0. All jobs were done, none twice. Not tried: Procrastinate and db-scheduler.*

## Enforcement

| Check | Where |
|---|---|
| The setting fits the project's databases and login | `guide check` (TENANT-01) |
| Forgetting the organization | Postgres, or the plugin for MongoDB |
| A table without protection | An integration test ([TENANT-SHARED-04](shared-tables.md)) |
| Folder names | `guide check` (STYLE-NAME-10) |
| One organization holds up another | An integration test (TENANT-08d) |
| The rest | Review |
