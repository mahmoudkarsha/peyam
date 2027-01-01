# Naming

Part of [Code Style and Naming](index.md).

## STYLE-NAME-01 Each language's official style

Case follows each language's official style guide:

| | TypeScript | Python | Java | Dart |
|---|---|---|---|---|
| Style guide | [Google TypeScript](https://google.github.io/styleguide/tsguide.html) | [PEP 8](https://peps.python.org/pep-0008/) | [Google Java](https://google.github.io/styleguide/javaguide.html) | [Effective Dart](https://dart.dev/effective-dart/style) |
| Files | `kebab-case.ts` | `snake_case.py` | `PascalCase.java` | `snake_case.dart` |
| Folders, packages | `kebab-case` | `snake_case` | `lowercase` | `snake_case` |
| Classes, types, enums | `PascalCase` | `PascalCase` | `PascalCase` | `PascalCase` |
| Functions, methods, variables | `camelCase` | `snake_case` | `camelCase` | `camelCase` |
| Constants | `UPPER_SNAKE_CASE` | `UPPER_SNAKE_CASE` | `UPPER_SNAKE_CASE` | `camelCase` |
| Enum values | `PascalCase` | `UPPER_SNAKE_CASE` | `UPPER_SNAKE_CASE` | `camelCase` |

- Acronyms are written as words: `HttpClient`, `userId`, `parseJson`, not `HTTPClient` or
  `userID`. All four style guides say so.

## STYLE-NAME-02 One name for each business concept

A business concept has **one** name, used the same way in code, database, API, docs and diagrams.
If the business says "order", the code never says "purchase" for the same thing. A new business term is added to the glossary on the same branch that introduces it.

- **STYLE-NAME-02a** A glossary is required only with `domain: ddd`: each bounded context has one in its README ([DES-DDD-03](../../choices/domain/ddd/index.md)). Words that
  mean the same in the whole project are in `docs/glossary.md`. Other projects MAY have that file too.
- **STYLE-NAME-02b** It is a table with one row per word, in the order of the alphabet: `| Word | What it means | Never called |`.

## STYLE-NAME-03 No abbreviations

Names are written out: `customer`, not `cust`; `quantity`, not `qty`; `index` in a loop is fine as
`i`. Allowed abbreviations are only the ones everyone knows:

`id`, `url`, `uri`, `http`, `api`, `db`, `sql`, `json`, `xml`, `html`, `css`, `ui`, `io`, `os`,
`dto`, `min`, `max`, `config`, `env`, `ms` (in units, STYLE-NAME-07).

`auth` is not one of them, because it means two things (STYLE-NAME-10).

## STYLE-NAME-04 Booleans read as yes/no questions

Boolean variables, fields and functions start with `is`, `has`, `can`, `should` or `was`
(Python: `is_`, `has_`, …): `isActive`, `hasAccess`, `canEdit`, `wasNotified`.

- ❌ `active`, `access`, `flag`, `status` (for a boolean)
- Names are positive: `isEnabled`, not `isNotDisabled`.
- **Not in the API and the database.** JSON fields and columns have no `is`: `"paid": true`, `paid boolean`
  ([API-DES-03](../api/design-conventions.md), [DATA-NAME-02c](../data/naming.md)). Types that only mirror one of them (a request or
  response DTO, a generated client) keep its name. The domain's own types have `isPaid`, and the mapper between the two
  translates. In an ORM model, the property is `isPaid` and its column `paid`.

## STYLE-NAME-05 Functions start with a verb

Functions and methods say what they do: `createOrder`, `findById`, `calculateTotal`,
`sendInvoice`. Common verbs have fixed meanings:

| Verb | Means |
|---|---|
| `get…` | Returns something that exists, or throws |
| `find…` | Returns something or nothing (`null`, `None`, `Optional`) |
| `list…` | Returns a collection, possibly empty |
| `create…`, `update…`, `delete…` | Changes stored data |
| `is…`, `has…`, `can…` | Returns a boolean |
| `to…` | Converts (`toResponse`, `toDomain`) |

Exception: a feature's public API and domain methods MAY use the business verb alone
(`order.cancel()`, `OrdersApi.place()`).

## STYLE-NAME-06 Classes say what they do

A class name is a noun that says its role: `OrderRepository`, `PaymentService`, `InvoicePdfRenderer`,
`OrderMapper`. Names that say nothing about the role are not allowed:

❌ `Manager`, `Helper`, `Util` / `Utils`, `Handler` (outside framework handlers), `Data`, `Info`
as the class name or its suffix.

Stack-specific role suffixes (`.controller.ts`, `_screen.dart`, `Controller.java`) are listed in
each stack file.

## STYLE-NAME-07 Units in the name

When the type doesn't carry the unit, the name does: `timeoutMs`, `priceCents`, `sizeBytes`,
`distanceKm`, `createdAtUtc`. A type that carries the unit (`Duration`, `Money`, `Instant`) needs no
suffix, and SHOULD be preferred.

## STYLE-NAME-08 Singular vs plural

**Something about one entity is singular. Something named after the feature uses the feature's
name, which is plural.**

| What | Number | ✅ | ❌ |
|---|---|---|---|
| Entities, value objects, enums, DTOs | Singular | `User`, `OrderStatus`, `CreateUserRequest` | `Users`, `OrderStatuses` |
| Classes that work on an entity: services, repositories, controllers, mappers | Singular entity + role | `UserService`, `UserRepository`, `UserController` | `UsersService`, `UsersRepository` |
| Their files | Same as the class | `user.service.ts`, `user_repository.dart`, `UserService.java`, `service.py` in `users/` | `users.service.ts` |
| Feature folders | Plural (or a mass noun) | `features/users/`, `features/orders/`, `features/authentication/`, `features/billing/` | `features/user/` |
| Feature-level names: module, public entry point | Same as the folder | `UsersModule`, `users.module.ts`, `UsersApi.java`, `users.dart` | `UserModule` |
| Collections | Plural | `users`, `activeOrders` | `userList`, `userArray` |
| One item | Singular | `user`, `order` | |
| Maps | Plural value + key | `usersById`, `ordersByCustomerId` | `userMap` |
| Counts | Singular + `Count` | `userCount` | `numUsers`, `usersCount` |
| Pages and screens | Like their address: plural for the list, singular for one | `/users`: `UsersPage`, `UsersScreen`. `/users/42`: `UserPage`. `/users/new`: `NewUserPage` | `UserListScreen`, `UserDetailPage` |

- Nest's CLI generates plural names (`UsersService`, `users.service.ts`); rename them to the
  singular when generating.
- Database names follow [DATA-NAME](../data/naming.md); REST paths and JSON
  fields follow [API-DES](../api/design-conventions.md).

## STYLE-NAME-09 Enforced by linters and review

Case and file names are checked by the linters configured in [rules/code-quality](../code-quality/linting.md), and reserved
names by `guide check` (STYLE-NAME-10). The rest of this page is checked in review.

## STYLE-NAME-10 Reserved names for users and access

### How it works

Almost every project has users, and every project tends to name that part differently: `auth`, `security`, `identity`,
`iam`. The worst one is `auth`, because it stands for two different questions:

- **Authentication:** who is this? Someone logs in, and the backend knows it's Sara.
- **Authorization:** what may they do? Sara may read invoices, but not delete them.

A folder called `auth` ends up with both, and nobody can tell from an `AuthGuard` which of the two it checks. So these
parts have the same names in every project, app and language:

| Name | What is in it | What is not |
|---|---|---|
| `authentication` | Login, logout, sessions, password reset, two-factor, who the current user is | Roles and permissions |
| `authorization` | Roles, permissions, the guard that checks them | Login and sessions |
| `users` | A person's profile: name, photo, language | Passwords, roles |
| `organizations` | The customers' separate spaces: members, invitations | What a role may do |
| `operations` | What our own super admins do: customers, switches, audit log | Anything for the customers' people |
| `<entity>.policy` | Rules about one thing: is this order yours? Lives in that entity's feature | Rules that hold for the whole app |

### Rules

- **STYLE-NAME-10a** The names in the table are used for exactly these things: for apps (`apps/authentication`), packages
  (`packages/authorization`), features (`features/users/`) and shared code (`shared/authentication/`).
- **STYLE-NAME-10b** These are not used as the name of an app, package, bounded context, feature or shared folder:

  | Not used | Instead |
  |---|---|
  | `auth`, `security`, `iam` | `authentication` or `authorization`, or both, each with its own part |
  | `authn`, `login`, `identity` | `authentication` |
  | `authz`, `access-control`, `acl`, `permissions` | `authorization` |
  | `tenant`, `tenants`, `workspace`, `workspaces` | `organizations` |

- **STYLE-NAME-10c** Classes and functions use the same words: `AuthenticationGuard` checks that someone is logged in,
  `AuthorizationGuard` that they are allowed to do this. Not `AuthGuard`.
- **STYLE-NAME-10d** Names that a library or a standard expects stay as they are: the file `auth.ts` and the path `/api/auth`
  of Better Auth, the `Authorization` header, Spring's `SecurityConfig`.
- **STYLE-NAME-10e** Inside `authentication`, a use case may have its everyday name: `features/authentication/login/`.
- **STYLE-NAME-10f** When the word means something else in the business, such as a desk that people rent in a `workspaces`
  feature, an ADR names STYLE-NAME-10 and the folder's name in backticks, and says what it means here.

`guide check` reports every folder of STYLE-NAME-10b that has no such ADR.
