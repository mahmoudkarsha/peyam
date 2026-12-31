import { type Span, SpanStatusCode, trace } from "@opentelemetry/api";
import { afterEach, describe, expect, it, vi } from "vitest";
import { traced } from "./traced.js";

const span = {
  recordException: vi.fn(),
  setStatus: vi.fn(),
  end: vi.fn(),
};

/** Every span that the code starts is the one above. */
function watchSpans() {
  const startActiveSpan = vi.fn(
    (_name: string, work: (started: Span) => unknown) =>
      work(span as unknown as Span),
  );
  vi.spyOn(trace, "getTracer").mockReturnValue({
    startActiveSpan,
  } as never);
  return startActiveSpan;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("traced", () => {
  it("gives back what the work gives", async () => {
    const startActiveSpan = watchSpans();

    const result = await traced("jobs.ring", async () => Promise.resolve(7));

    expect(result).toBe(7);
    expect(startActiveSpan.mock.calls[0]?.[0]).toBe("jobs.ring");
    expect(span.end).toHaveBeenCalledOnce();
    expect(span.setStatus).not.toHaveBeenCalled();
  });

  it("marks work that failed, and passes the error on", async () => {
    watchSpans();
    const error = new Error("broken");

    await expect(
      traced("jobs.ring", async () => Promise.reject(error)),
    ).rejects.toBe(error);

    expect(span.recordException).toHaveBeenCalledWith(error);
    expect(span.setStatus).toHaveBeenCalledWith({
      code: SpanStatusCode.ERROR,
    });
    expect(span.end).toHaveBeenCalledOnce();
  });
});
