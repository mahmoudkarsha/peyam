// Makes the operator ready to sign in, as they do it themselves: with the link of `create-super-admin` they choose a
// password, and then they set up their second step. Prints the lines for the `.env` of this stack.
//
//   node --env-file=.env operator.ts <email> <link>
import { randomBytes } from "node:crypto";
import { Session } from "../support/new/http.ts";
import { codeOf } from "../support/new/second-step.ts";
import { APIS, CONSOLE_ORIGIN } from "../support/new/settings.config.ts";

const email = process.argv[2] ?? "";
const token = new URL(process.argv[3] ?? "").searchParams.get("token") ?? "";
const password = randomBytes(24).toString("hex");
const session = new Session(APIS[0] ?? "", "browser", CONSOLE_ORIGIN);
const post = <T>(path: string, body: object): Promise<T> =>
  session.call<T>("POST", `/api/auth${path}`, body);

await post("/reset-password", { token, newPassword: password });
await post("/sign-in/email", { email, password });
const { totpURI } = await post<{ totpURI: string }>("/two-factor/enable", {
  password,
});
const secret = new URL(totpURI).searchParams.get("secret") ?? "";
await post("/two-factor/verify-totp", { code: codeOf(secret) });
process.stdout.write(
  `E2E_NEW_OPERATOR_EMAIL=${email}\nE2E_NEW_OPERATOR_PASSWORD=${password}\nE2E_NEW_OPERATOR_SECRET=${secret}\n`,
);
