import type { ErrorCode, FieldErrorCode, Problem } from "./generated/shop";

/** One field that the API refused. */
export interface FieldProblem {
  /** Where the field is: `items[0].quantity`. */
  field: string;
  code: FieldErrorCode;
}

interface ApiErrorDetails {
  errors?: readonly FieldProblem[] | undefined;
  traceId?: string | undefined;
  retryAfter?: number | undefined;
  cause?: unknown;
}

/** A failed call to the API: the only error that calls of the generated client throw (DES-ERR-08). */
export class ApiError extends Error {
  override readonly name = "ApiError";
  /** The HTTP status; 0 when no answer came. */
  readonly status: number;
  /**
   * The code in the error catalog, or `NO_CONNECTION` when no answer came. Better Auth has codes of its own, which this
   * type doesn't know (REACT-LOGIN-03).
   */
  readonly code: ErrorCode | "NO_CONNECTION";
  /** With `VALIDATION_FAILED`: the fields that are wrong. */
  readonly errors: readonly FieldProblem[];
  /** With 5xx: leads to the backend's trace (OBS-FE-03c). */
  readonly traceId: string | undefined;
  /** With `OVERLOADED` and `RATE_LIMITED`: after how many seconds to try again. */
  readonly retryAfter: number | undefined;

  constructor(
    status: number,
    code: ApiError["code"],
    { errors = [], traceId, retryAfter, cause }: ApiErrorDetails = {},
  ) {
    super(`${code} (${String(status)})`, { cause });
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.traceId = traceId;
    this.retryAfter = retryAfter;
  }

  /** The API answered "no" (4xx). Trying again won't help, and it isn't reported. */
  get isRefusal(): boolean {
    return this.status >= 400 && this.status < 500;
  }

  /** The API has too much to do (PROD-LOAD-04). It reports that itself. */
  get isOverloaded(): boolean {
    return this.code === "OVERLOADED";
  }
}

/** The error type of every generated hook. orval looks for this name. */
export type ErrorType<_Problem> = ApiError;

/**
 * Sends a request for the generated client, and returns the body of the answer.
 *
 * @throws ApiError when the API refuses the request or can't be reached, and when the answer isn't from the API.
 */
export async function apiFetch<Body>(
  path: string,
  options: RequestInit,
): Promise<Body> {
  const { response, text } = await send(new URL(path, apiUrl()), options);
  const body = parse(text);
  if (response.ok && body !== NOT_JSON) return body as Body;
  // An answer that isn't ours, such as the HTML page of a gateway or of the web app itself, has no code.
  const problem = body === NOT_JSON ? undefined : (body as Partial<Problem>);
  // The gateway refuses a body that is too large before the API sees it (SEC-IO-01d).
  const otherwise = response.status === 413 ? "REQUEST_TOO_LARGE" : "INTERNAL_ERROR";
  throw new ApiError(response.status, problem?.code ?? otherwise, {
    errors: problem?.errors,
    traceId: problem?.traceId,
    retryAfter: Number(response.headers.get("Retry-After")) || undefined,
  });
}

/**
 * The API's address in this environment, from `/config.js` (DEP-GW-05). The paths of the spec come after it, with their
 * `/v1`. `apps/api` is `apiUrl`; the client of another backend reads the name of that one.
 */
function apiUrl(): string {
  const { __CONFIG__: config } = window as { __CONFIG__?: { apiUrl?: string } };
  if (!config?.apiUrl) throw new Error("window.__CONFIG__ has no apiUrl");
  return config.apiUrl;
}

async function send(
  url: URL,
  options: RequestInit,
): Promise<{ response: Response; text: string }> {
  try {
    // "include": the API has an address of its own, and the browser sends it the login cookie only when asked to.
    const response = await fetch(url, { ...options, credentials: "include" });
    return { response, text: await response.text() };
  } catch (error) {
    // A request that was cancelled on purpose isn't a failure.
    if (options.signal?.aborted === true) throw error;
    throw new ApiError(0, "NO_CONNECTION", { cause: error });
  }
}

const NOT_JSON = Symbol("not JSON");

/** The JSON in an answer; `undefined` when it is empty, as with 204. */
function parse(text: string): unknown {
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return NOT_JSON;
  }
}
