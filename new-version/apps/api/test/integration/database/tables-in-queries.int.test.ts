import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { OWNER_DATABASE } from "../../support/databases.js";

/** An import of another area is stopped by the linter. This finds the queries that go around it, straight to the tables of another area. */
const CONTEXTS = new URL("../../../src/contexts/", import.meta.url);
/** Whose tables have no area in their name: the login, and who works in which organization. */
const PLAIN = "public";
/** They have none of their own in `public`, and ask `organizations` instead. */
const LATER = ["chat", "calls", "operations"];

/** `organizations.deletions`, for every table that there is. */
let tables: ReadonlySet<string>;
const owner = new Client({ connectionString: OWNER_DATABASE });
beforeAll(async () => {
  await owner.connect();
  const { rows } = await owner.query<{ name: string }>(
    `select schemaname || '.' || tablename as name from pg_tables
     where schemaname not in ('pg_catalog', 'information_schema')`,
  );
  tables = new Set(rows.map(({ name }) => name));
});
afterAll(async () => owner.end());

const withoutComments = (code: string) =>
  code.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/(^|\s)\/\/.*/g, "");

/** The tables that a source names: after a word of SQL, with the name of their area, or as the table of an entity. */
function tablesIn(source: string): string[] {
  const code = withoutComments(source);
  const inQueries = code.matchAll(
    /\b(?:from|join|into|update|table)\s+(?:only\s+)?(\w+)(?![.\w])/gi,
  );
  const withArea = code.matchAll(/\b([a-z]+\.[a-z_]+)\b/g);
  const entities = code.matchAll(/schema:\s*"(\w+)",\s*tableName:\s*"(\w+)"/g);
  const named = [
    ...[...inQueries].map(([, name = ""]) => `${PLAIN}.${name}`),
    ...[...withArea].map(([, name = ""]) => name),
    ...[...entities].map(([, area = "", name = ""]) => `${area}.${name}`),
  ];
  return named.filter((name) => tables.has(name));
}

const areaOf = (table: string) => table.split(".", 1)[0] ?? "";

/** `operations/features/customers/….ts: public.members`, for every table of somebody else. */
function foreignTablesOf(area: string): string[] {
  return readdirSync(new URL(`${area}/`, CONTEXTS), {
    recursive: true,
    encoding: "utf8",
  })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .flatMap((file) =>
      tablesIn(readFileSync(new URL(join(area, file), CONTEXTS), "utf8"))
        .filter((table) => areaOf(table) !== area)
        .map((table) => `${area}/${file.replaceAll("\\", "/")}: ${table}`),
    );
}

const areas = readdirSync(CONTEXTS);

describe("the tables that an area uses", () => {
  it.each(areas.filter((area) => LATER.includes(area)))(
    "are its own, and it asks the others for theirs: %s",
    (area) => {
      expect(foreignTablesOf(area)).toEqual([]);
    },
  );

  it("are never those of a later area", () => {
    const wrong = areas
      .filter((area) => !LATER.includes(area))
      .flatMap(foreignTablesOf)
      .filter((found) => !found.includes(`: ${PLAIN}.`));

    expect(wrong).toEqual([]);
  });
});

describe("this check", () => {
  it("finds a table in every way in which code names one", () => {
    const found = tablesIn(`
      // from members in a comment doesn't count
      await uow.query("select 1 from members m join users u on true");
      await uow.query(\`update organizations.deletions set last_error = ''\`);
      @Entity({ schema: "authentication", tableName: "erasures" })
      import { x } from "members";
    `);

    expect(found).toEqual([
      "public.members",
      "public.users",
      "organizations.deletions",
      "authentication.erasures",
    ]);
  });
});
