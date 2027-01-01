import { once } from "node:events";
import type { ServerResponse } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

/** Proxies and phones close a connection on which nothing happens. */
const HEARTBEAT_MS = 15_000;
/** The listener then connects again, and the login is checked again (API-STR-04d). */
const LONGEST_MS = 30 * 60_000;
/** For a listener that doesn't take the end. Shorter than the time that a stopping app has. */
const LAST_BYTES_MS = 10_000;
const COMMENT = ":\n\n";

/** One event, as the contract describes it (API-STR-03). */
export interface StreamEvent {
  /** Where to go on after a lost connection. The browser sends the last one back as `Last-Event-ID`. */
  readonly id?: string;
  readonly data: { readonly type: string };
}

/** How one stream ends, and what it says when the work fails. */
export interface SendOptions {
  /** What the last event says when the work fails: the same Problem Details as in any other answer. It also logs the error. */
  readonly describeFailure: (error: unknown) => object;
  /** `StopSignal.signal`, for a stream without an end. One that ends by itself is finished during the stop. */
  readonly stopping?: AbortSignal;
  readonly heartbeatMs?: number;
  readonly longestMs?: number;
  readonly lastBytesMs?: number;
}

/**
 * Answers a request with a stream of events (API-STR). An error before the first event is thrown, so it gets a normal
 * error answer. `source` gets a signal that is aborted when nobody listens any more, the app stops or the longest time
 * is over: it passes it on to everything that it calls. That includes a wait for the next event.
 */
export async function sendEvents(
  response: ServerResponse,
  source: (signal: AbortSignal) => AsyncIterable<StreamEvent>,
  options: SendOptions,
): Promise<void> {
  // The listener can leave while the login is checked, and `close` doesn't come a second time.
  if (response.destroyed) return;
  const end = endOfStream(response, options);
  try {
    await stream(response, source(end.signal), end.signal, options);
  } finally {
    end.release();
  }
}

/** One signal for every reason to close a stream. */
function endOfStream(
  response: ServerResponse,
  { stopping, longestMs = LONGEST_MS }: SendOptions,
) {
  const over = new AbortController();
  const end = () => {
    over.abort();
  };
  response.once("close", end);
  stopping?.addEventListener("abort", end, { once: true });
  if (stopping?.aborted === true) end();
  const longest = setTimeout(end, longestMs);
  const release = () => {
    clearTimeout(longest);
    stopping?.removeEventListener("abort", end);
    response.off("close", end);
    end();
  };
  return { signal: over.signal, release };
}

async function stream(
  response: ServerResponse,
  source: AsyncIterable<StreamEvent>,
  signal: AbortSignal,
  {
    describeFailure,
    heartbeatMs = HEARTBEAT_MS,
    lastBytesMs = LAST_BYTES_MS,
  }: SendOptions,
): Promise<void> {
  const events = source[Symbol.asyncIterator]();
  const first = events.next();
  await firstOrLate(first, heartbeatMs, signal);
  open(response);
  const heartbeat = setInterval(() => {
    // A listener that reads nothing gets no comments either: they would pile up.
    if (!response.writableNeedDrain) response.write(COMMENT);
  }, heartbeatMs);
  try {
    let next = await unlessAborted(first, signal);
    while (next.done !== true) {
      await write(response, next.value, signal);
      next = await unlessAborted(events.next(), signal);
    }
  } catch (error) {
    if (!signal.aborted)
      response.write(
        frame({
          data: {
            type: "FAILED",
            problem: describeFailure(error),
          } as StreamEvent["data"],
        }),
      );
  } finally {
    clearInterval(heartbeat);
    close(response, lastBytesMs);
    // Lets the source clean up. It may still be busy, so nobody waits for it.
    events.return?.().catch(() => undefined);
  }
}

/**
 * Waits for the first event, so that an error before it is still a normal answer. A source that has nothing to say for
 * a while, such as for work that is still queued, gets its stream anyway: without it, the connection would be silent.
 */
async function firstOrLate(
  first: Promise<unknown>,
  waitMs: number,
  signal: AbortSignal,
): Promise<void> {
  const waiting = new AbortController();
  try {
    await unlessAborted(
      Promise.race([
        first,
        sleep(waitMs, undefined, { signal: waiting.signal }),
      ]),
      signal,
    );
  } catch (error) {
    if (!signal.aborted) throw error;
  } finally {
    waiting.abort();
  }
}

function open(response: ServerResponse): void {
  response.setHeader("Content-Type", "text/event-stream");
  response.setHeader("Cache-Control", "no-store");
  response.writeHead(200);
  // Sends the headers at once, so the listener knows that it is connected.
  response.write(COMMENT);
}

function frame({ id, data }: StreamEvent): string {
  const name = id === undefined ? "" : `id: ${id}\n`;
  return `${name}data: ${JSON.stringify(data)}\n\n`;
}

/** Waits when the listener is slower than the source. Otherwise everything it hasn't read yet would fill the memory. */
async function write(
  response: ServerResponse,
  event: StreamEvent,
  signal: AbortSignal,
): Promise<void> {
  if (!response.write(frame(event))) await once(response, "drain", { signal });
}

/** Ends the answer, and drops a listener that doesn't take the rest: its connection would hold up a stop. */
function close(response: ServerResponse, waitMs: number): void {
  response.end();
  if (response.destroyed) return;
  const drop = setTimeout(() => response.destroy(), waitMs);
  response.once("close", () => {
    clearTimeout(drop);
  });
}

/** The result, or an error as soon as the signal says stop: a source may wait for hours for its next event. */
async function unlessAborted<Result>(
  work: Promise<Result>,
  signal: AbortSignal,
): Promise<Result> {
  const waiting = new AbortController();
  const aborted = once(signal, "abort", { signal: waiting.signal }).then(() => {
    signal.throwIfAborted();
  });
  try {
    signal.throwIfAborted();
    return (await Promise.race([work, aborted])) as Result;
  } finally {
    waiting.abort();
    // Whichever of the two lost may still fail, and nobody waits for it any more.
    void Promise.allSettled([work, aborted]);
  }
}
