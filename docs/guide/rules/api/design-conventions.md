# Design Conventions

Part of [API and Contracts](index.md).

Based on Google's API Improvement Proposals and Zalando's RESTful API Guidelines, adjusted to this
guide's naming rules.

## API-DES-01 URLs

- **API-DES-01a** Resources are plural nouns in kebab-case, with path parameters in camelCase:
  `/v1/orders/{orderId}`, `/v1/order-returns`.
- **API-DES-01b** Nesting goes at most one level deep, and only for real ownership:
  `/v1/customers/{customerId}/orders`. Deeper resources get their own top-level path.
- **API-DES-01c** No verbs in paths, except actions that aren't create, read, update or delete:
  `POST /v1/orders/{orderId}/cancel`.
- **API-DES-01d** No trailing slashes and no file extensions.

## API-DES-02 Methods and status codes

| Method | Use | Success |
|---|---|---|
| `GET` | Read; never changes anything | `200` |
| `POST` | Create, or run an action | `201` with a `Location` header (create), `200` or `204` (action) |
| `PATCH` | Change some fields, as JSON Merge Patch (RFC 7396) | `200` with the updated resource |
| `PUT` | Replace the whole resource | `200` |
| `DELETE` | Remove | `204` |

Errors use the statuses of DES-ERR-03d and the Problem Details body of DES-ERR-05.

## API-DES-03 JSON

| What | Rule | Example |
|---|---|---|
| Field names | camelCase | `"createdAt"` |
| Enum values | `UPPER_SNAKE` | `"status": "SHIPPED"` |
| IDs | Strings (UUIDv7), never auto-increment numbers | `"orderId": "0192f4a1-…"` |
| Dates and times | ISO 8601 in UTC with `Z` | `"2026-12-21T10:15:00Z"` |
| Dates without a time | `YYYY-MM-DD` | `"birthDate": "1990-04-02"` |
| Money | Integer minor units and an ISO 4217 currency | `{ "amount": 1999, "currency": "EUR" }` |
| Prices smaller than a cent | Integer millionths of the currency (API-DES-06) | `{ "amountMicros": 1250, "currency": "USD" }` |
| Missing values | Left out of the response, not `null`, unless `null` means something | |
| Booleans | Named as a statement, without `is` | `"paid": true` |

## API-DES-04 Lists

- **API-DES-04a** A list is always wrapped in an object, so fields can be added later:
  `{ "items": [ … ], "nextCursor": "…" }`.
- **API-DES-04b** Pagination uses a cursor: `?limit=20&cursor=…`. `nextCursor` is missing on the
  last page. `limit` has a default (20) and a maximum (100).
- **API-DES-04c** Filters are query parameters named after the field (`?status=SHIPPED`). Sorting
  uses `sort`, with `-` for descending and commas for several fields: `?sort=-createdAt,orderId`.

## API-DES-05 Safe retries

`POST` requests that create something or move money accept an `Idempotency-Key` header. The same
key within 24 hours returns the first response instead of doing the work again. The simplest place for the key is a unique column of the thing that is made: the second request finds the row, and answers
with it.

## API-DES-06 Amounts smaller than a cent

Things that are counted in large numbers, such as messages or the words of an AI model, cost parts of a cent each. In whole cents, a thousand uses at 0.2 cents would cost nothing.

- **API-DES-06a** Such amounts are whole numbers of **millionths** of the currency: `1250` micros of a dollar are 0.00125 dollars. The field ends in `Micros`, so nobody takes them for cents.
- **API-DES-06b** They are only for prices per piece, usage and limits on it. What a customer pays, such as an invoice, is normal money.
- **API-DES-06c** Rounding to cents happens **once**, on the sum, where the invoice is made. Never for each use.
