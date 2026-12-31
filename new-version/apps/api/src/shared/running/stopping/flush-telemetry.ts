import { logs, metrics, trace } from "@opentelemetry/api";

/** Sends the logs, traces and metrics that are still waiting. Without telemetry there is nothing to do. */
export async function flushTelemetry(): Promise<void> {
  const traces = trace.getTracerProvider() as Provider;
  const providers = [
    traces.getDelegate?.() ?? traces,
    metrics.getMeterProvider() as Provider,
    logs.getLoggerProvider() as Provider,
  ];
  await Promise.allSettled(
    providers.map(async (provider) => {
      await provider.forceFlush?.();
    }),
  );
}

/** What the SDK's providers have, and those of the API alone don't. The one for traces is behind another. */
interface Provider {
  getDelegate?: () => Provider;
  forceFlush?: () => Promise<void>;
}
