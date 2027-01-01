import { Logger } from "@nestjs/common";
import { isAPIError } from "better-auth/api";

const logger = new Logger("BetterAuth");

/**
 * Writes a message of the login library into the log. Only the message: what comes with it can have an email address in
 * it (OBS-LOG-06a). The library calls some refusals errors, and everybody can cause one.
 */
export function logMessage(
  level: string,
  message: string,
  ...details: unknown[]
): void {
  const isRefusal = details.some(
    (detail) => isAPIError(detail) && detail.statusCode < 500,
  );
  if (isRefusal || (level !== "error" && level !== "warn"))
    logger.debug(message);
  else logger[level](message);
}
