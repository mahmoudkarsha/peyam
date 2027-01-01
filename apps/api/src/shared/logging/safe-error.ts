import { stdSerializers, type LogFn, type Logger } from "pino";

const SAFE_TEXT =
  "a database error; its text is left out because it can have personal data in it";

/** What a database's error says without naming a value. */
const SAFE_FIELDS = ["code", "constraint", "table", "column"] as const;

/**
 * For pino's `serializers: { err: safeError }`: logs an error, and leaves the text out when it comes from the database (OBS-LOG-06d).
 *
 * Such a text has the values in it: `Key (email)=(ana@example.com) already exists`, or Drizzle's `params: ana@example.com`. The
 * name, the code, the constraint and the place in our code are enough to find the mistake.
 */
export function safeError(error: unknown): object {
  if (!(error instanceof Error)) return { type: typeof error };
  const chain = causesOf(error);
  const fromDatabase = chain.findLast(isFromDatabase);
  if (fromDatabase === undefined) return stdSerializers.err(error);
  return {
    type: error.name,
    message: SAFE_TEXT,
    ...Object.fromEntries(
      SAFE_FIELDS.map((field) => [field, read(fromDatabase, field)]),
    ),
    stack: chain.map(placesOf).join("\ncaused by:\n"),
  };
}

/**
 * For pino's `hooks: { logMethod: withSafeText }`. A line without a text of its own, such as `logger.error(error)`, gets the
 * text of the error, and that isn't safe either.
 */
export function withSafeText(
  this: Logger,
  args: Parameters<LogFn>,
  log: LogFn,
): void {
  const [first, text] = args as readonly unknown[];
  const error =
    first instanceof Error
      ? first
      : (first as { err?: unknown } | null | undefined)?.err;
  const needsText =
    text === undefined &&
    error instanceof Error &&
    causesOf(error).some(isFromDatabase);
  if (!needsText) log.apply(this, args);
  else
    log.call(
      this,
      first instanceof Error ? { err: first } : (first as object),
      SAFE_TEXT,
    );
}

/** The error, and what led to it. At most ten, because an error can be its own cause. */
function causesOf(error: Error): readonly Error[] {
  const chain: Error[] = [];
  let next: unknown = error;
  while (next instanceof Error && !chain.includes(next) && chain.length < 10) {
    chain.push(next);
    next = next.cause ?? read(next, "previous"); // MikroORM's name for it
  }
  return chain;
}

/** The errors whose text has values in it, by name: MongoDB's, Mongoose's and Drizzle's. */
const NAMES =
  /^(Mongo|CastError|ValidationError|DocumentNotFoundError|DrizzleQueryError)/;

function isFromDatabase(error: Error): boolean {
  // Postgres: a severity, and a code of five characters. MikroORM's errors have one of these as their cause.
  const isFromPostgres =
    read(error, "severity") !== undefined &&
    /^[0-9A-Z]{5}$/.test(String(read(error, "code")));
  return (
    isFromPostgres ||
    NAMES.test(error.name) ||
    NAMES.test(error.constructor.name)
  );
}

/** The lines `at …` of a stack. The first lines repeat the text. */
function placesOf({ name, stack = "" }: Error): string {
  return [
    name,
    ...stack.split("\n").filter((line) => /^\s+at /.test(line)),
  ].join("\n");
}

function read(error: Error, field: string): unknown {
  return (error as unknown as Record<string, unknown>)[field];
}
