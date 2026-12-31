import { MikroORM } from "@mikro-orm/postgresql";
import { MikroOrmUnitOfWork } from "@/shared/database/mikro-orm-unit-of-work.js";
import type { EncryptedColumn } from "./encrypted-columns.js";
import type { EncryptionKeys } from "./encryption-keys.js";
import { reencrypt, type ReencryptionResult } from "./reencrypt.js";
import { SecretBox } from "./secret-box.js";

/** What the command is started with. */
export interface ReencryptionSettings {
  /** With the login of the app: row-level security holds here too. */
  readonly databaseUrl: string;
  readonly keys: EncryptionKeys;
  readonly columns: readonly EncryptedColumn[];
}

/** Runs the re-encryption over all organizations, without Nest. */
export async function reencryptDatabase({
  databaseUrl,
  keys,
  columns,
}: ReencryptionSettings): Promise<ReencryptionResult[]> {
  const orm = await MikroORM.init({
    clientUrl: databaseUrl,
    entities: [],
    discovery: { warnWhenNoEntities: false },
  });
  try {
    const uow = new MikroOrmUnitOfWork(orm.em);
    const organizations = await uow.run(async () =>
      uow.query<{ id: string }>("select id from organizations order by id"),
    );
    return await reencrypt({
      uow,
      box: new SecretBox(keys),
      columns,
      organizationIds: organizations.map(({ id }) => id),
    });
  } finally {
    await orm.close();
  }
}
