import { SpanStatusCode, trace } from "@opentelemetry/api";

/** Wraps work that no request started in a span of its own, so its queries and calls belong together (OBS-TRC-02a). */
export async function traced<Result>(
  name: string,
  work: () => Promise<Result>,
): Promise<Result> {
  return trace.getTracer("api").startActiveSpan(name, async (span) => {
    try {
      return await work();
    } catch (error) {
      span.recordException(error instanceof Error ? error : String(error));
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}
