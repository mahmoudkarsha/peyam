# Security events

Part of [Security](index.md). What every backend logs, so that somebody can see an attack. It holds with and without
[attack detection](../../choices/attack-detection/index.md) at the gateway.

## How it works

An attack has two sides, and each is seen from another place:

```mermaid
flowchart LR
  request["A request"] --> gateway["Gateway<br/>sees the text:<br/>is this SQL?"]
  gateway --> app["App<br/>sees the meaning:<br/>is this order theirs?"]
  gateway -->|"attack.suspected<br/>request.refused"| logs[("Logs")]
  app -->|"security.*"| logs
  logs --> you["Dashboard, alerts,<br/>or a search"]
```

Somebody who changes the number in `/v1/orders/42` sends a perfectly normal request. Only the app knows that order 42 belongs to somebody else. It already
answers correctly, with `404`. But when nobody writes it down, the person can try ten thousand numbers, and nobody ever hears of it.

So the app logs four events. Nothing changes for the user: the answer stays the same, and nobody is locked out by a log line.

## SEC-EVENT-01 Four events with fixed names

| `event.name` | When | Level |
|---|---|---|
| `security.login_failed` | A login with a wrong password, an unknown account or a wrong code | `INFO` |
| `security.rate_limited` | The app answered `429` ([SEC-HTTP-07](http.md)) | `INFO` |
| `security.access_denied` | Somebody who is logged in asks for something that isn't theirs, or that they may not do | `WARN` |
| `security.token_invalid` | A signed token was changed, or is signed by somebody else | `WARN` |

- **SEC-EVENT-01a** The first two are `INFO`, because normal people cause them every day. Many of them are the sign. The other two hardly ever happen by
  accident, because our own app shows no button for them.
- **SEC-EVENT-01b** A token that is only too old isn't an event. That happens to everybody.
- **SEC-EVENT-01c** The names never change. Dashboards, alerts and the runbook look for them ([OBS-LOG-03](../observability/logging.md)).
- **SEC-EVENT-01d** A project MAY add its own, such as `security.export_large`. The name starts with `security.`.
- **SEC-EVENT-01e** What administrators do has rules of its own: [AUTHZ-07](../../choices/authorization/index.md) for roles, and the audit log of the
  [operations console](../../choices/operations-console/index.md) (OPS-05).

## SEC-EVENT-02 The fields

| Field | What it is |
|---|---|
| `clientAddress` | The visitor's address, as the gateway passes it on ([DEP-GW-07d](../infrastructure/gateway-caddy.md)) |
| `userId`, `organizationId` | Who is logged in, when somebody is |
| `account` | Only for `login_failed`: the account they tried, as a text that nobody can read back |
| `method`, `route` | `GET` and `/v1/orders/:id`: the route as the code has it, not the address with the number |
| `status` | What the app answered |
| `reason` | Only for `token_invalid`: the library's name for the problem |

- **SEC-EVENT-02a** Never the typed name or email address. People type their password into the wrong field, and the log would have it.
- **SEC-EVENT-02b** Never a password, a token, a cookie or a body, also not a part of it (OBS-LOG-06).
- **SEC-EVENT-02c** `account` is an HMAC-SHA-256 of the address in lower case, cut to 16 characters. Its key is a secret of its own,
  `SECURITY_EVENTS_KEY` (`openssl rand -hex 32`). Without a key, somebody with the log could try out known addresses. The same address always gives the
  same text, so "200 tries on one account" is visible, also for an account that doesn't exist.

## SEC-EVENT-03 One place in the code

The code that writes these lines is in one file, `shared/security-events/`. Nobody writes `security.` anywhere else. These places call it:

| Event | NestJS | FastAPI | Spring Boot |
|---|---|---|---|
| `login_failed` | Better Auth's `hooks.after` | – (the login is in Better Auth) | – |
| `rate_limited` | The first middleware, when an answer is `429` | The handler of `RateLimitExceeded` | The filter that refuses |
| `access_denied` | The global `ExceptionFilter` | The handler of `DomainError` | `@RestControllerAdvice` |
| `token_invalid` | The guard | The dependency that reads the token | `AuthenticationEntryPoint` |

- **SEC-EVENT-03a** Somebody else's order gives `404`, exactly like one that doesn't exist (AUTHZ-05). So the error carries a mark for the log that never
  gets into the answer:

  ```ts
  if (order === null || !orderPolicy.mayRead(user, order)) {
    throw new OrderNotFoundError(id, { isDenied: order !== null });
  }
  ```

- **SEC-EVENT-03b** With [shared tables](../../choices/multitenancy/shared-tables.md), the database already hides the rows of other organizations. The app then can't tell "not
  theirs" from "doesn't exist", and doesn't ask twice only for a log line. Many `404` from one address show it (`request.refused`, at the gateway).
- **SEC-EVENT-03c** An integration test asks for something of another user, and finds one `security.access_denied` in the log. It goes next to the test of
  AUTHZ-06a.

## SEC-EVENT-04 NestJS with Better Auth

`shared/security-events/security-events.ts`:

```ts
import { Logger } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac } from "node:crypto";

const EVENTS = {
  login_failed: ["log", "login failed"],
  rate_limited: ["log", "too many requests"],
  access_denied: ["warn", "access denied"],
  token_invalid: ["warn", "token invalid"],
} as const;

/** What is known about the request that is being answered. */
interface Caller { clientAddress?: string; userId?: string; organizationId?: string }

const logger = new Logger("SecurityEvents");
const callers = new AsyncLocalStorage<Caller>();

/** Logs what only the app can see of an attack (SEC-EVENT-01). Never give it a typed name, a password or a token. */
export function securityEvent(name: keyof typeof EVENTS, fields: Record<string, unknown> = {}): void {
  const [level, message] = EVENTS[name];
  logger[level]({ "event.name": `security.${name}`, ...callers.getStore(), ...fields }, message);
}

/** Adds who is calling to every later event of this request. The guard calls it after it has checked the login. */
export function rememberCaller(caller: Caller): void {
  Object.assign(callers.getStore() ?? {}, caller);
}

/** An account without its name: the same address always gives the same text (SEC-EVENT-02c). */
export function accountKey(email: unknown): string | undefined {
  if (typeof email !== "string") return undefined;
  const key = process.env.SECURITY_EVENTS_KEY!; // in a real app from the config module (SEC-SECRET-05)
  return createHmac("sha256", key).update(email.trim().toLowerCase()).digest("hex").slice(0, 16);
}

/** Runs before everything else, also before Better Auth, so it sees every answer. */
export function watchAnswers(request: Request, response: Response, next: NextFunction): void {
  callers.run({ clientAddress: request.ip }, () => {
    response.on("finish", () => {
      if (response.statusCode === 429) securityEvent("rate_limited", { method: request.method });
    });
    next();
  });
}
```

`main.ts`: before Better Auth.

```ts
app.use(watchAnswers);
app.use("/api/auth", toNodeHandler(auth));
```

`auth.ts`: one more setting for `betterAuth({ … })`. Wrong passwords and unknown accounts are both `401`.

```ts
import { createAuthMiddleware, isAPIError } from "better-auth/api";

  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      const answer = ctx.context.returned;
      const isRefused = isAPIError(answer) && answer.statusCode === 401;
      if (ctx.path.startsWith("/sign-in/") && isRefused) {
        securityEvent("login_failed", { account: accountKey(ctx.body?.email) });
      }
    }),
  },
```

The guard calls `rememberCaller({ userId: session.user.id })` next to `request.user = …`. The global filter:

```ts
if (error instanceof ForbiddenException || (error instanceof DomainError && error.isDenied)) {
  securityEvent("access_denied", { method: request.method, route: request.route?.path, status });
}
```

A backend that checks a signed token (AUTHN-SVC-05):

```ts
import { errors, jwtVerify } from "jose";

try {
  await jwtVerify(token, keys, { issuer: "shop", audience: "shop", algorithms: ["ES256"] });
} catch (error) {
  if (error instanceof errors.JOSEError && !(error instanceof errors.JWTExpired)) {
    securityEvent("token_invalid", { reason: error.code });
  }
  throw new UnauthorizedException();
}
```

A session cookie that somebody changed looks to Better Auth like no login at all, so there is no event for it.

## SEC-EVENT-05 FastAPI

`shared/security_events.py`:

```python
"""What only the app can see of an attack (SEC-EVENT-01)."""

import logging

from starlette.requests import Request

_LOG = logging.getLogger("security_events")
_EVENTS = {
    "rate_limited": (logging.INFO, "too many requests"),
    "access_denied": (logging.WARNING, "access denied"),
    "token_invalid": (logging.WARNING, "token invalid"),
}


def security_event(name: str, request: Request, **fields: object) -> None:
    """Logs one event about this request. Never give it a typed name, a password or a token."""
    level, message = _EVENTS[name]
    about = {
        "event.name": f"security.{name}",
        "clientAddress": request.client.host if request.client else None,
        "userId": getattr(request.state, "user_id", None),
        "method": request.method,
        "route": getattr(request.scope.get("route"), "path", None),
    }
    _LOG.log(level, message, extra={k: v for k, v in (about | fields).items() if v is not None})
```

The places that call it. The dependency that reads the token also sets `request.state.user_id`:

```python
@app.exception_handler(DomainError)
async def domain_error(request: Request, error: DomainError) -> JSONResponse:
    if error.is_denied:  # also for every ForbiddenError
        security_event("access_denied", request, status=error.status)
    return problem_details(error)


@app.exception_handler(RateLimitExceeded)
async def too_many_requests(request: Request, _: RateLimitExceeded) -> JSONResponse:
    security_event("rate_limited", request)
    return problem_details(RateLimitedError())


try:
    claims = jwt.decode(token, key, algorithms=["ES256"], audience="shop", issuer="shop")
except jwt.ExpiredSignatureError as error:
    raise UnauthenticatedError from error
except jwt.InvalidTokenError as error:
    if token:
        security_event("token_invalid", request, reason=type(error).__name__)
    raise UnauthenticatedError from error
```

`slowapi` also writes a line of its own, with the address in its text. `logging.getLogger("slowapi").setLevel(logging.ERROR)` switches it off.

## SEC-EVENT-06 Spring Boot

```java
/** Logs what only the app can see of an attack (SEC-EVENT-01). Never give it a typed name, a password or a token. */
@Component
public class SecurityEvents {
  private static final Logger log = LoggerFactory.getLogger(SecurityEvents.class);

  public void accessDenied(HttpServletRequest request, int status) {
    about(log.atWarn(), "security.access_denied", request).addKeyValue("status", status).log("access denied");
  }

  public void tokenInvalid(HttpServletRequest request, String reason) {
    about(log.atWarn(), "security.token_invalid", request).addKeyValue("reason", reason).log("token invalid");
  }

  public void rateLimited(HttpServletRequest request) {
    about(log.atInfo(), "security.rate_limited", request).log("too many requests");
  }

  private LoggingEventBuilder about(LoggingEventBuilder line, String name, HttpServletRequest request) {
    return line.addKeyValue("event.name", name)
        .addKeyValue("clientAddress", request.getRemoteAddr())
        .addKeyValue("userId", request.getRemoteUser())
        .addKeyValue("method", request.getMethod())
        .addKeyValue("route", request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
  }
}
```

- `accessDenied`: from the `@RestControllerAdvice`, for `AccessDeniedException` and for a `DomainException` with the mark. What Spring Security refuses before a
  controller goes to an `AccessDeniedHandler`, which calls it too.
- `tokenInvalid`: from the `AuthenticationEntryPoint`, when the cause is a `BadJwtException` that isn't a `JwtValidationException`. That one means that the
  signature is good, but a claim isn't: mostly the time.
- The OpenTelemetry agent sends no fields of a line unless it is told to: `OTEL_INSTRUMENTATION_COMMON_LOGGING_STRUCTURED_ATTRIBUTES_INCLUDED=*`. The Compose files
  set it. The name has changed before, so look it up when you update the agent.

## SEC-EVENT-07 It is personal data

An address and a user ID point to a person ([personal data](personal-data.md)). They are allowed here, because a project may protect itself against
attacks, and only for that.

- **SEC-EVENT-07a** `docs/personal-data.md` has a line for it: *Security events: client address, user ID, account key. To find attacks. Kept for 14 days, in
  the logs* (OBS-INFRA-04; with `basic`, until the log file is full).
- **SEC-EVENT-07b** Nobody uses them for anything else, such as finding out when somebody works.
- **SEC-EVENT-07c** After an attack, the lines that matter are saved elsewhere before they are deleted, and removed when the case is closed. The
  [runbook](../production/production-down.md) says how.

*Checked (2026-12-25): the NestJS code with NestJS 11.2.15, Better Auth 1.7.32, nestjs-pino 5.3.2, `@nestjs/throttler` 6.8.0 and `jose` 6.3.1, with SQLite in memory: a wrong
password, an unknown account, too many tries (Better Auth's limit and the throttler's), another user's order, an order that doesn't exist, a page for
administrators, and an expired and a changed token. Each gave the event above or none, and no password was in the log. The FastAPI code with FastAPI 0.138, `slowapi` 0.1.10 and
`PyJWT` 2.15.1: the same without the login. Both used a shared key (`HS256`) in place of `ES256`. **Not run: the Spring Boot code**, and `organizationId`.*
