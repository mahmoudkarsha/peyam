// What the tests also need to know about the running stack. The addresses that `guide update` writes are in addresses.config.ts.

/** The operations console. */
export const CONSOLE =
  process.env["E2E_CONSOLE_URL"] ?? "http://localhost:8103";

/** The uploaded files. */
export const FILES = process.env["E2E_FILES_URL"] ?? "http://localhost:8100";

/** What Docker calls the container of a service. The name of the stack is the one in compose.yml, or the one that it was started with. */
export const containerOf = (service: string): string =>
  `${process.env["COMPOSE_PROJECT_NAME"] ?? "peyam-v2"}-${service}-1`;
