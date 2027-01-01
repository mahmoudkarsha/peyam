# Calls to Other Systems

Part of [Design](index.md). A payment provider, a mail server, another service of ours: how the app calls something that can be slow or down.

## How it works

A database in the same network nearly always answers. Something behind the internet sometimes doesn't, and the worst case isn't an error. It is **silence**:

```mermaid
sequenceDiagram
  participant U as 200 users
  participant A as api
  participant P as payment provider
  U->>A: requests
  A->>P: charge
  Note over P: hangs, answers nothing
  Note over A: every request waits and<br/>keeps memory and connections
  U->>A: "show my orders"
  Note over A: nothing is free any more:<br/>all of the app is down
```

The provider has a problem, and *our whole app* is down, also the parts that never needed the provider. Four things prevent that:

| | What it does | In this case |
|---|---|---|
| **Timeout** | Stops waiting after a fixed time | The 200 requests fail after 3 seconds, and set everything free |
| **Retry** | Tries again after a short pause | Helps when only one answer got lost |
| **Limit** | Only so many calls at the same time | The provider can take 20 places of ours, not all |
| **Circuit breaker** | After several failures in a row, doesn't call at all for a while | Users get their answer at once, and the provider gets time to recover |

A retry is the dangerous one. A call that got no answer **may have worked**. When it charged a card, trying again charges it twice.

## DES-CALL-01 Every call has a timeout

- **DES-CALL-01a** There is always a timeout, also in scripts and jobs. Several libraries have none by default: `fetch` waits for minutes, and Java's `RestClient` forever.
- **DES-CALL-01b** 3 seconds is a good start for a call that a user waits for. In a [job](../../choices/async/index.md) it may be longer.
- **DES-CALL-01c** All tries together end before the caller itself gives up. When the web app waits 10 seconds, three tries of 5 seconds are for nobody.

## DES-CALL-02 Repeat only what is worth it

| Answer | Again? |
|---|---|
| No connection, no answer, `502`, `503`, `504` | Yes |
| `429` | Yes, after the time in its `Retry-After` |
| `400`, `401`, `404`, `409`, `422` | No. The answer will be the same |
| `500` | No, except when the other side says so |

At most **two** more tries, with a growing pause that has some chance in it. Without that chance, everybody comes back at the same moment.

## DES-CALL-03 Repeat only what is safe

- **DES-CALL-03a** Reading is safe, and so is setting something to a fixed value.
- **DES-CALL-03b** Creating something or moving money is safe only with an **idempotency key**: the same key for every try, so that the other side knows it again (API-DES-05). When the other
  side doesn't support one, it isn't repeated. Somebody, or a job, first looks at what happened.
- **DES-CALL-03c** Only **one** layer repeats. Three layers with three tries each are 27 calls to a server that is already in trouble.

## DES-CALL-04 What if it is down

Each client says in the README of its feature what happens without an answer:

| Way | Example |
|---|---|
| Later | The email waits as a [job](../../choices/async/index.md). Always the best, when nobody waits for the result |
| Without it | The page appears without recommendations |
| The last known answer | Yesterday's exchange rate, with its date |
| An error | "Paying isn't possible right now": `503` with a code from the catalog, never `500` |

## DES-CALL-05 Limit and circuit breaker

Required for a call that runs in most requests, or that goes to a provider outside. For the others, a timeout is enough.

- **DES-CALL-05a** At most 20 calls at the same time to one system. The next one fails at once.
- **DES-CALL-05b** After 5 failures in a row, nothing is sent for 10 seconds. Then one call tries whether it works again.
- **DES-CALL-05c** Only the failures of DES-CALL-02 that are worth repeating count. A `404` says that the other side is well.

## DES-CALL-06 In code

All of it is in the one class that calls the system. The use cases know its interface and its errors only.

**TypeScript**, with [cockatiel](https://github.com/connor4312/cockatiel):

```ts
const isUnavailable = handleWhen((error) => error instanceof ProviderUnavailableError);
const policy = wrap(
  retry(isUnavailable, { maxAttempts: 2, backoff: new ExponentialBackoff({ initialDelay: 200, maxDelay: 1000 }) }),
  circuitBreaker(isUnavailable, { halfOpenAfter: 10_000, breaker: new ConsecutiveBreaker(5) }),
  bulkhead(20),
);

async function get(url: string): Promise<Response> {
  return policy.execute(async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) }).catch((cause: unknown) => {
      throw new ProviderUnavailableError({ cause });
    });
    if ([502, 503, 504].includes(response.status)) throw new ProviderUnavailableError();
    return response;
  });
}
```

`maxAttempts` counts only the further tries. While the breaker is open, `BrokenCircuitError` comes at once.

**Python**, with httpx and [stamina](https://stamina.hynek.me):

```python
client = httpx.AsyncClient(base_url=settings.billing_url, timeout=httpx.Timeout(3, connect=1), limits=httpx.Limits(max_connections=20))


def is_worth_repeating(error: Exception) -> bool:
    if isinstance(error, httpx.HTTPStatusError):
        return error.response.status_code in (502, 503, 504)
    return isinstance(error, httpx.TransportError)


@stamina.retry(on=is_worth_repeating, attempts=3, timeout=8)
async def is_blocked(customer_id: str) -> bool:
    response = await client.get(f"/v1/internal/customers/{customer_id}")
    response.raise_for_status()
    return response.json()["blocked"]
```

`attempts` counts all tries. When `max_connections` are in use, the next call waits, and the timeout ends that too.

**Java**: Spring Framework 7 has `@Retryable` and `@ConcurrencyLimit` built in (`@EnableResilientMethods`). The timeouts are settings: `spring.http.clients.connect-timeout: 1s` and
`spring.http.clients.read-timeout: 3s`. A circuit breaker comes from [Resilience4j](https://resilience4j.readme.io).

*Tried: cockatiel 4.0 against a server that was slow, broken and well again; stamina and httpx with a server that failed twice. Not run: the Java settings.*

## DES-CALL-07 Seen

- **DES-CALL-07a** A call that failed after all its tries is an error in the log, with the name of the system. The single tries are warnings.
- **DES-CALL-07b** An integration test per client has a server that doesn't answer, and checks that the client gives up in time.
