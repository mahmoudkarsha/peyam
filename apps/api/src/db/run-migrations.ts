import { fileURLToPath } from "node:url";
import { Migrator } from "@mikro-orm/migrations";
import { MikroORM } from "@mikro-orm/postgresql";

/**
 * Runs the migrations that the database doesn't have yet.
 *
 * @param clientUrl - The database, with the login of its owner.
 * @param path - The folder of the migrations. Only a test has another one.
 * @returns How many were run.
 */
export async function runMigrations(
  clientUrl: string,
  path = fileURLToPath(new URL("../../migrations", import.meta.url)),
): Promise<number> {
  const orm = await MikroORM.init({
    clientUrl,
    extensions: [Migrator],
    entities: [],
    discovery: { warnWhenNoEntities: false },
    migrations: {
      path,
      glob: "!(*.d).ts",
      snapshot: false,
    },
  });
  try {
    return (await orm.migrator.up()).length;
  } finally {
    await orm.close();
  }
}
