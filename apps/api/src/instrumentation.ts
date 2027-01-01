import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { register } from "import-in-the-middle/register-hooks.mjs";
import { safeAddress } from "./shared/telemetry/without-secrets.js";
import { withoutValues } from "./shared/telemetry/without-values.js";

/**
 * Traces, metrics and logs (OBS-TRC-01). It starts before the app, with `node --import`, because it changes the libraries while they are
 * loaded. The `OTEL_…` variables say where everything goes, and `OTEL_SDK_DISABLED=true` switches it off.
 */
// Our code is ES modules, and without this hook only what is loaded with `require` is seen.
register();
new NodeSDK({
  instrumentations: [
    getNodeAutoInstrumentations({
      "@opentelemetry/instrumentation-fs": { enabled: false }, // OBS-TRC-01c
      "@opentelemetry/instrumentation-http": {
        // Its own path and query would have secrets in them.
        startIncomingSpanHook: ({ url }) => safeAddress(url),
      },
      "@opentelemetry/instrumentation-pg": {
        // Or looking into the outbox, twice a second, would fill the traces.
        requireParentSpan: true,
        requestHook: (span, { query }) =>
          span.setAttribute("db.query.text", withoutValues(query.text)),
      },
    }),
  ],
}).start();
