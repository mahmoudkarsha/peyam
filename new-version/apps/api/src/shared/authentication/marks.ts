import { SetMetadata } from "@nestjs/common";

/** The mark of {@link Public}, for the guards. */
export const PUBLIC = "authentication:public";

/** Opens an endpoint to everybody. */
export const Public = () => SetMetadata(PUBLIC, true);

/** The mark of {@link AllowWhenSuspended}, for the guard. */
export const ALLOWED_WHEN_SUSPENDED = "authentication:allowed-when-suspended";

/**
 * Lets the people of a suspended organization use an endpoint. For what tells them about the suspension, and for what belongs to a person
 * and not to the organization, such as their own account.
 */
export const AllowWhenSuspended = () =>
  SetMetadata(ALLOWED_WHEN_SUSPENDED, true);

/** The mark of {@link AllowWithoutSecondStep}, for the guard. */
export const ALLOWED_WITHOUT_SECOND_STEP =
  "authentication:allowed-without-second-step";

/**
 * Lets somebody use an endpoint who must have a second step at the login and has none yet. Only for what they need to set it up, and for
 * their own account and logins.
 */
export const AllowWithoutSecondStep = () =>
  SetMetadata(ALLOWED_WITHOUT_SECOND_STEP, true);
