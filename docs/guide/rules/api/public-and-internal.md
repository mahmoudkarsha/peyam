# Public and Internal Endpoints

Part of [API and Contracts](index.md).

## How it works

An API has two kinds of callers. Our own apps use it, and sometimes also programs that **customers** write. Many projects build a second API for those. Then the same order
exists twice, with two sets of names, checks and bugs, and one of them is always a little behind.

This guide has **one API** for everybody. `/v1/orders` is the same address for the web app and for a customer's program. What differs is a promise:

| | Public | Internal |
|---|---|---|
| Who calls it | Our apps, and customers' programs with an [API key](../../choices/authentication/api-keys.md) | Only our apps, with a user's login |
| In the public docs | Yes | No |
| May it change? | Only as in [API-VER](versioning.md): customers' programs would break | Any time, together with our apps |

```mermaid
flowchart LR
  web["Web app, with a login"] --> public["Public endpoints"]
  web --> internal["Internal endpoints"]
  program["Customer's program, with an API key"] --> public
  program -.->|"403"| internal
```

"Internal" is not a way to hide something. Everybody can see in their browser what a web app calls. An internal endpoint checks the login and the permission like every other one.

## API-PUB-01 Every endpoint says which one it is

- **API-PUB-01a** Every operation in the spec has `x-internal: true` or `x-internal: false`. The linter refuses one without it (API-CHK-01), because a forgotten mark would make an
  endpoint public.
- **API-PUB-01b** A new endpoint is internal. It becomes public when a customer needs it, and the owner decides that: a promise is hard to take back.
- **API-PUB-01c** A project without customers' programs has `x-internal: true` everywhere.

```yaml
paths:
  /v1/orders/{orderId}:
    get:
      operationId: getOrder
      x-internal: false
      security: [{ session: [] }, { apiKey: ["order:read"] }]
  /v1/order-notes:
    get:
      operationId: listOrderNotes
      x-internal: true
      security: [{ session: [] }]
```

## API-PUB-02 The spec says who may call

`security` lists `session`, and for a public operation also `apiKey` with the permission it needs ([AUTHZ-04](../../choices/authorization/index.md)). An internal operation never lists `apiKey`.

## API-PUB-03 The public docs are made from the public part

```sh
npx @redocly/cli bundle contracts/openapi.yaml --config contracts/public.redocly.yaml -o public-openapi.yaml
```

```yaml
# contracts/public.redocly.yaml: leaves out what is internal (API-PUB-03)
extends: [minimal]
decorators:
  remove-x-internal: on
  remove-unused-components: on
```

- **API-PUB-03a** Redocly removes the operations, but keeps an address that has `parameters` of its own, and the names of all tags. So an address with only internal operations, and a tag with only internal operations, get `x-internal: true` themselves:

```yaml
/v1/orders/{orderId}/notes:
  x-internal: true # the whole address, because no operation of it is public
  parameters:
    - { $ref: "#/components/parameters/OrderId" }
  get:
    operationId: listOrderNotes
    x-internal: true
```

- **API-PUB-03b** After the first bundle, read the public file once: no address and no tag in it may be internal.

Clients and packages for customers are generated from this file too. Our own apps use the whole spec.

## API-PUB-04 A test tries the keys

An integration test reads the spec, and calls **every** operation with an API key that has all permissions a key can have:

- **API-PUB-04a** An operation with `x-internal: true` answers `403`.
- **API-PUB-04b** A public one doesn't answer `401`.

So neither the mark in the spec nor the one in the code can be wrong alone.

## API-PUB-05 One owner for each endpoint

An endpoint belongs to one feature, and with `domain: ddd` to one [context](../../choices/domain/ddd/index.md). Its tag, its files in the spec and its error codes are that owner's. An answer
that needs data of two contexts comes from the one whose question it is, which asks the other through its public API (DES-DDD-05). It never reads the other's tables.

*Checked with Redocly CLI 2.99 (2026-12-25): the linter refused an operation without the mark, and the bundle had no internal operation and none of the schemas that only those used.*
