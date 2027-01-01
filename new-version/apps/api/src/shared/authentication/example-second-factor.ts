import { symmetricEncrypt } from "better-auth/crypto";
import type { Pool } from "pg";
import type { Auth } from "./auth.js";

/**
 * Gives an account a second factor with a secret that everybody can read, as the library would store it. Only for the example data of a
 * developer's computer: a super admin gets nowhere without one, and nobody should have to set it up after each new database.
 *
 * @param secret - 32 letters and digits. An authenticator app wants it in Base32.
 */
export async function addExampleFactor(
  auth: Auth,
  pool: Pool,
  { userId, secret }: { userId: string; secret: string },
): Promise<void> {
  const { secretConfig: key } = await auth.$context;
  await pool.query(
    `insert into two_factors (id, user_id, secret, backup_codes, verified) select gen_random_uuid(), $1, $2, $3, true
     where not exists (select 1 from two_factors where user_id = $1)`,
    [
      userId,
      await symmetricEncrypt({ key, data: secret }),
      await symmetricEncrypt({ key, data: "[]" }),
    ],
  );
  await pool.query(
    "update users set two_factor_enabled = true where id = $1 and not coalesce(two_factor_enabled, false)",
    [userId],
  );
}
