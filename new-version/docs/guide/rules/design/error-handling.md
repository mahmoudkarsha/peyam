# Error Handling

Part of [Design and Architecture](index.md). Applies to every app, whatever its architecture.

There are two kinds of failure:

| Kind | Examples | Handled by |
|---|---|---|
| **Expected** | Order not found, payment declined, order already shipped, invalid input, another system that is down or doesn't answer in time | A typed exception with a code from the catalog, turned into a Problem Details response |
| **Unexpected** | A bug, the app's own database is down | Nobody in business code. It reaches the top-level handler: logged with its stack trace, answered with `500 INTERNAL_ERROR` |

## Exceptions

### DES-ERR-01 Expected failures are typed exceptions

- **DES-ERR-01a** Every app has one base class for expected failures in `shared/errors/`. It
  carries a `code` from the catalog (DES-ERR-02). Each expected failure is a subclass named after
  what went wrong: `OrderNotFoundError` (`OrderNotFoundException` in Java).
- **DES-ERR-01b** Expected failures are thrown, not returned. Result types (`Result<T, E>`,
  `Either`) are not used for them.
- **DES-ERR-01c** The exception is thrown where the rule lives. With a `rich` or `ddd` domain
  ([DES-DOM-03](../../choices/domain/index.md)), that's the entity, value object or domain service. "Not
  found" is thrown by the application layer.

| Stack | Base class | Example |
|---|---|---|
| NestJS, React | `class DomainError extends Error { constructor(readonly code: ErrorCode, …) }` | `OrderNotFoundError` |
| Spring Boot | `abstract class DomainException extends RuntimeException { ErrorCode code() }` | `OrderNotFoundException` |
| FastAPI | `class DomainError(Exception)` with a `code: ErrorCode` attribute | `OrderNotFoundError` |
| Flutter | `abstract class DomainError implements Exception { ErrorCode get code; }` | `OrderNotFoundError` |

## The error catalog

### DES-ERR-02 `contracts/errors.yaml` is the source of truth

Every code an app can return is listed in `contracts/errors.yaml`, next to `openapi.yaml`
(STR-03c):

```yaml
# contracts/errors.yaml: every error code the API can return (DES-ERR-02)
errors:
  ORDER_NOT_FOUND:
    status: 404
    title: Order not found
    when: The order doesn't exist or belongs to another customer.
    action: Check the order ID. Retrying won't help.
    feature: orders
  ORDER_ALREADY_SHIPPED:
    status: 409
    title: Order already shipped
    when: Cancelling or changing an order after it shipped.
    action: Show the order as shipped and offer a return instead.
    feature: orders
```

Every entry has all six fields. `feature` is the feature that throws it, or `shared`.

### DES-ERR-03 Codes are stable

- **DES-ERR-03a** Codes are `UPPER_SNAKE` and start with the entity or feature they belong to:
  `ORDER_NOT_FOUND`, `PAYMENT_DECLINED`.
- **DES-ERR-03b** Every catalog has these shared codes, with no entity prefix:

  | Code | Status | When |
  |---|---|---|
  | `VALIDATION_FAILED` | 400 | The request is malformed or fails input validation; details in `errors[]` |
  | `UNAUTHENTICATED` | 401 | No valid credentials |
  | `FORBIDDEN` | 403 | Authenticated, but not allowed |
  | `NOT_FOUND` | 404 | The route doesn't exist |
  | `CONCURRENT_CHANGE` | 409 | Somebody else changed the same thing at the same moment ([DATA-SCH-07](../data/schema-design.md)). Load it again |
  | `REQUEST_TOO_LARGE` | 413 | The body is larger than allowed (SEC-IO-01d). Not `VALIDATION_FAILED`: no field is wrong |
  | `RATE_LIMITED` | 429 | Too many requests |
  | `OVERLOADED` | 503 | The app refuses some requests, so that the others work ([PROD-LOAD-03](../production/overload.md)) |
  | `INTERNAL_ERROR` | 500 | Any unexpected failure |

- **DES-ERR-03c** Once released, a code never changes meaning and is never reused. A code that is
  no longer thrown stays in the catalog with `deprecated: true`.
- **DES-ERR-03d** Status codes follow this table:

  | Situation | Status |
  |---|---|
  | The thing doesn't exist (or the caller may not know it exists) | 404 |
  | A business rule forbids it in the current state | 409 |
  | The input breaks a business rule that doesn't depend on state (`QUANTITY_TOO_LARGE`) | 422 |
  | An external system refused it (`PAYMENT_DECLINED`) | 422 |
  | An external system is down, or doesn't answer in time | 503, code `<SYSTEM>_UNAVAILABLE` |

### DES-ERR-04 Code constants are generated

The backend's and each frontend's `ErrorCode` type is generated from the catalog, and so is the
public docs page of error codes (DOC-PUB-01). Code is never written as a string literal
(`"ORDER_NOT_FOUND"`); it uses the generated constant. The generator is defined in
[API-ERR-02](../api/errors.md).

## The response

### DES-ERR-05 Errors are returned as Problem Details

Every error response follows [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457)
with `Content-Type: application/problem+json`, plus a `code` field and, for validation, an
`errors` list:

```json
{
  "type": "https://docs.example.com/errors/order-not-found",
  "title": "Order not found",
  "status": 404,
  "detail": "Order 8f2c… does not exist.",
  "instance": "/orders/8f2c…",
  "code": "ORDER_NOT_FOUND",
  "errors": [{ "field": "items[0].quantity", "code": "TOO_SMALL" }]
}
```

- **DES-ERR-05a** `type` is the error's page in the public docs. Without public docs, and for an error that has no
  page there because only our own apps can get it, it is `about:blank`. `title` and `status` come from the catalog.
- **DES-ERR-05b** `errors` is only there with `VALIDATION_FAILED`, with the codes of [API-ERR-03](../api/errors.md); it is in this example to show
  its form. `detail` is for developers. It MUST NOT contain stack traces, SQL, class names
  or other customers' data. Clients show messages based on `code`, never `detail`.
- **DES-ERR-05c** When a client has to show *which* things are in the way, such as the orders that still use an address, the response has one more field with a
  name and a schema of its own, for example `orders: [{ id, number }]` (an "extension member" in RFC 9457). The spec describes it as
  `Problem` plus that field. There is no free `params` or `data` object: nobody would know what is in it.

### DES-ERR-06 One handler per app turns exceptions into responses

- **DES-ERR-06a** One global handler in the API layer (in `shared/errors/`) maps the base class to
  its catalog entry, validation failures to `VALIDATION_FAILED`, and everything else to
  `500 INTERNAL_ERROR`. Controllers never build error responses themselves.
- **DES-ERR-06b** Expected failures are logged without a stack trace, at `info`. Unexpected ones
  are logged with the stack trace, at `error` ([OBS-LOG-05](../observability/logging.md)).

| Stack | Handler |
|---|---|
| NestJS | Global `ExceptionFilter` (`@Catch()`), registered as `APP_FILTER`; `ValidationPipe`'s `exceptionFactory` throws `VALIDATION_FAILED` |
| Spring Boot | `@RestControllerAdvice` extending `ResponseEntityExceptionHandler`, returning `ProblemDetail` with `setProperty("code", …)`; `spring.mvc.problemdetails.enabled=true` |
| FastAPI | `app.add_exception_handler(DomainError, …)` and `RequestValidationError` → 400 `VALIDATION_FAILED` (overriding FastAPI's default 422) |

## Catching

### DES-ERR-07 Catch only to do something

- **DES-ERR-07a** A `catch` MUST do one of: translate the error into another one (keeping the
  original as the cause), retry, run a fallback the issue asks for, or clean up and rethrow.
  An empty `catch`, or catching just to log and continue, is not allowed.
- **DES-ERR-07b** Infrastructure errors don't leak upward. A unique-key violation becomes
  `OrderAlreadyExistsError` in the repository, and an HTTP 402 from the payment provider becomes
  `PaymentDeclinedError` in its adapter. ORM, driver and HTTP-client exceptions never reach the
  application or domain code.
- **DES-ERR-07c** Catch-all handlers exist only at the edges: the global handler, and the top of
  each background job or message consumer (which logs and lets the job's retry policy decide).

## Frontends

### DES-ERR-08 Frontends map codes to messages

- **DES-ERR-08a** The API client turns every Problem Details response into one error type with
  `code`, `status` and `errors[]` (React: in `shared/http/`; Flutter: a `dio` interceptor).
- **DES-ERR-08b** Messages shown to users are translations keyed by code (`errors.ORDER_NOT_FOUND`).
  An unknown code shows a generic message. `errors[]` entries are shown on their form fields.
