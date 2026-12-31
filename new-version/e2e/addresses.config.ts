// The addresses for the E2E tests: the full stack on this computer (scripts/up.sh), unless the environment says others.

/** The web app. */
export const WEB = process.env["E2E_BASE_URL"] ?? "http://localhost:8102";

/** The API. */
export const API = process.env["E2E_API_URL"] ?? "http://localhost:8101";

/** The mail catcher. */
export const MAIL = process.env["E2E_MAIL_URL"] ?? "http://localhost:8125";
