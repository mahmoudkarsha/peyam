import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { LimitName } from "./limits.js";

/** A mail server from the console, as it is stored. */
export interface StoredMailServer {
  readonly id: string;
  readonly host: string;
  readonly port: number;
  readonly username: string | null;
  readonly password_ciphertext: string | null;
  readonly sender: string;
}

/** Everything that super admins changed. A limit that isn't here has its default. */
export interface StoredSettings {
  readonly limits: Readonly<Partial<Record<LimitName, number>>>;
  readonly mail: StoredMailServer | null;
}

/** Where the password of the mail server is stored. It is bound to its row (`SecretBox`). */
export const mailPasswordOf = (id: string) =>
  ({
    table: "public.mail_settings",
    column: "password_ciphertext",
    id,
  }) as const;

/** In one statement, so that all of it is from the same moment. */
const READ = `select
  (select coalesce(jsonb_object_agg(name, value), '{}') from platform_limits) as limits,
  (select to_jsonb(m) from mail_settings m) as mail`;

/** Reads everything in a transaction of its own. */
export async function readStoredSettings(
  uow: UnitOfWork,
): Promise<StoredSettings> {
  return uow.outside(async () =>
    uow.run(async () => {
      const [row] = await uow.query<StoredSettings>(READ);
      if (row === undefined) throw new Error("no answer");
      return row;
    }),
  );
}
