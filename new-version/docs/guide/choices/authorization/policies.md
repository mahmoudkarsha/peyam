# Policies: is this one theirs?

Part of [Authorization](index.md). In every project with a login, whatever `authorization:` says.

## How it works

A **policy** is a small set of functions about one entity. Each gets the user and the thing, and answers yes or no. It reads nothing from
the database, so it is easy to read and to test.

## AUTHZ-POL-01 One policy per entity, inside its feature

It is called `<entity>.policy` and lives where the feature's rules are: `features/orders/domain/order.policy.ts`
(`order_policy.py`, `OrderPolicy.java`).

```ts
import type { Permission } from "./permissions.js";

interface CurrentUser { readonly id: string; readonly permissions: readonly Permission[] }
interface Order { readonly id: string; readonly customerId: string; readonly status: "PLACED" | "SHIPPED" }

/** What a user may do with one order. */
export const orderPolicy = {
  mayRead: (user: CurrentUser, order: Order) => order.customerId === user.id || user.permissions.includes("order:read-all"),
  mayCancel: (user: CurrentUser, order: Order) => order.customerId === user.id,
};
```

- **AUTHZ-POL-01a** The function's name starts with `may`: `mayCancel(user, order)`.
- **AUTHZ-POL-01b** Rules that hold for *everybody* are not in the policy but in the entity. "A shipped order can't be cancelled" belongs in
  `order.cancel()`, which answers `409` with a code of its own (AUTHZ-05). In the policy it would be a `403`, and the customer would read "not allowed" instead of "shipped already".

## AUTHZ-POL-02 The use case asks

The application service loads the thing, asks the policy, then acts. Not the controller: a job or another controller that calls the same
use case would go around it.

```ts
const order = await this.orders.find(id);
if (order === null || !orderPolicy.mayRead(user, order)) throw new OrderNotFoundError(id); // 404 for both
if (!orderPolicy.mayCancel(user, order)) throw new ForbiddenError(); // 403
order.cancel(); // 409 ORDER_ALREADY_SHIPPED, when it is too late
```

## AUTHZ-POL-03 Lists are filtered by the database

- **AUTHZ-POL-03a** The query itself has the condition: `where customer_id = $1`. Loading everything and filtering afterwards gives wrong page
  numbers and totals, and one forgotten filter shows everything.
- **AUTHZ-POL-03b** The repository's method takes the user or the owner as a parameter that can't be left out:
  `listForCustomer(customerId, page)`. There is no plain `list()`.
- **AUTHZ-POL-03c** The filter and `mayRead` say the same. The test of AUTHZ-06c finds it when they don't.

## AUTHZ-POL-04 Fields

- **AUTHZ-POL-04a** Some users see fewer fields. They get a response type of their own (`CustomerOrderResponse`,
  `StaffOrderResponse`), never one type with fields that are sometimes empty.
- **AUTHZ-POL-04b** What a user may *send* is limited in the same way: a request type has only the fields its caller may change
  ([SEC-IO](../../rules/security/input-and-output.md)).

## AUTHZ-POL-05 A library only when the rules grow

Plain functions are enough for most projects. When a TypeScript project needs the same rules in the backend, in React and in queries,
[CASL](https://casl.js.org/) MAY replace them, for all policies of the app at once.

## Checked with

NestJS 12 (2026-12-24): the policy above with an owner, a stranger, an accountant and an administrator.
