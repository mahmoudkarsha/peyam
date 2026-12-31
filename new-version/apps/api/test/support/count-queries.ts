import { AsyncLocalStorage } from "node:async_hooks";
import pg from "pg";
import { StandingReader } from "@/contexts/organizations/features/organization-standing/application/standing-reader.js";

const counting = new AsyncLocalStorage<string[]>();

// The app keeps the `query` of each connection as it is when it connects (`watchPostgres`), so this is put in when the file is
// imported, before the app starts.
// oxlint-disable-next-line typescript/unbound-method -- it is called with its own client below
const original: (...args: never[]) => unknown = pg.Client.prototype.query;
pg.Client.prototype.query = function (this: pg.Client, ...args: unknown[]) {
  counting.getStore()?.push(textIn(args[0]));
  return original.apply(this, args as never[]);
} as typeof pg.Client.prototype.query;

// The standing of an organization is remembered for a few seconds, and then read again at any request. That isn't counted, or the clock would
// decide how many statements a work has.
// oxlint-disable-next-line typescript/unbound-method -- it is called with its own service below
const find = StandingReader.prototype.find;
StandingReader.prototype.find = async function (organizationId) {
  return counting.exit(async () => find.call(this, organizationId));
};

/** A statement comes as a text, or with its values in an object. */
function textIn(statement: unknown): string {
  if (typeof statement === "string") return statement;
  const { text } = statement as { readonly text?: unknown };
  return typeof text === "string" ? text : "";
}

/**
 * The statements that the database gets for this work, each without its values and as if every list in it had one of them. Two works that ask
 * the same for different numbers of things have the same ones, and when they don't, the test shows which.
 */
export async function statementsOf(
  work: () => Promise<unknown>,
): Promise<readonly string[]> {
  const statements: string[] = [];
  await counting.run(statements, work);
  return statements.map(withoutValues);
}

/** Values are parameters, or stand in the text itself. */
function withoutValues(statement: string): string {
  return statement
    .replaceAll(/'(?:[^']|'')*'/g, "?")
    .replaceAll(/\$\d+/g, "?")
    .replaceAll(/(?<=\blimit )\d+/g, "?")
    .replaceAll(/\?(?:\s*,\s*\?)+/g, "?");
}
