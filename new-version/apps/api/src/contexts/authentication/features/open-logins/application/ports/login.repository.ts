import type { Login, OpenLogin } from "../login.js";

/** The logins in the tables of the login library. Every call is inside `run(…)`. */
export abstract class LoginRepository {
  /** Those with which somebody may be in this organization now, whichever one they look at. */
  abstract reaching(
    organizationId: string,
    logins: readonly Login[],
  ): Promise<OpenLogin[]>;
  /** The IDs of the logins that are still good for something. */
  abstract openAmong(logins: readonly Login[]): Promise<string[]>;
}
