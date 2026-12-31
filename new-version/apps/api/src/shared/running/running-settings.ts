/** The numbers of `src/shared/running/`. `project.yml` changes them per app (`limits`), and the Compose files pass them on. */
export interface RunningSettings {
  /** Refuses above this part of the memory it may use, and accepts again 10 below it (PROD-LOAD-02). */
  overloadMemoryPercent: number;
  /** Refuses when its own work starts later than this, and accepts again at a fifth of it. */
  overloadDelayMs: number;
  /** Refuses above so many open requests, and accepts again at three quarters of it. */
  overloadOpenRequests: number;
  /** How long open requests and jobs may take once the app was asked to stop (PROD-STOP-01). */
  stopTimeoutSeconds: number;
  /** A job that takes longer is logged while it runs (PROD-HEAVY-02b). */
  heavyJobSeconds: number;
  /** A query that gives more rows is logged (PROD-HEAVY-04). */
  heavyResultRows: number;
  /** The web apps on another origin that may read the answers (SEC-HTTP-04). The refusal needs them too. */
  corsOrigins: readonly string[];
  /** Whether slow requests are logged. With traces they aren't, because the traces show them (PROD-HEAVY-01). */
  logSlowRequests: boolean;
  /** After so long with a full memory and hardly any requests, the app restarts (PROD-LOAD-05b). */
  leakSeconds: number;
}

type Environment = Readonly<Record<string, string | undefined>>;

/**
 * Reads the settings from the environment variables, and takes the guide's numbers for those that aren't there.
 *
 * @param env - `process.env`. Only `src/config/` reads it.
 * @throws Error when a number isn't one, so that the app doesn't start with it.
 */
export function readRunningSettings(env: Environment): RunningSettings {
  return {
    overloadMemoryPercent: numberIn(env, "OVERLOAD_MEMORY_PERCENT", 85),
    overloadDelayMs: numberIn(env, "OVERLOAD_DELAY_MS", 500),
    overloadOpenRequests: numberIn(env, "OVERLOAD_OPEN_REQUESTS", 200),
    stopTimeoutSeconds: numberIn(env, "STOP_TIMEOUT_SECONDS", 20),
    heavyJobSeconds: numberIn(env, "HEAVY_JOB_SECONDS", 60),
    heavyResultRows: numberIn(env, "HEAVY_RESULT_ROWS", 5000),
    corsOrigins: (env["CORS_ORIGINS"] ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin !== ""),
    logSlowRequests: !sendsTraces(env),
    leakSeconds: 300,
  };
}

function numberIn(env: Environment, name: string, otherwise: number): number {
  const text = env[name];
  if (text === undefined || text === "") return otherwise;
  const number = Number(text);
  if (!Number.isFinite(number) || number <= 0)
    throw new Error(`${name} must be a number above 0`);
  return number;
}

/** Without an address to send to, or switched off, there are no traces (OBS-TRC-01). */
function sendsTraces(env: Environment): boolean {
  return (
    Boolean(env["OTEL_EXPORTER_OTLP_ENDPOINT"]) &&
    env["OTEL_SDK_DISABLED"]?.toLowerCase() !== "true"
  );
}
