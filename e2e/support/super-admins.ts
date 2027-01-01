import type { APIRequestContext } from "@playwright/test";
import { CONSOLE } from "../stack.config.ts";
import { Client } from "./client.ts";
import { runIn } from "./containers.ts";
import { newPerson, type Person } from "./people.ts";
import { codeOf, secretIn } from "./second-step.ts";

/** Somebody who runs the platform. */
export interface SuperAdmin extends Person {
  /** The key in their authenticator app. */
  secret: string;
}

/**
 * Makes a super admin with the command that a server has (TEST-E2E-04), and does what they do then: a password by the link that the
 * command prints, and the second step. After that, `request` is logged in with both.
 */
export async function newSuperAdmin(
  request: APIRequestContext,
  person: Person,
): Promise<SuperAdmin> {
  const { email, password } = person;
  const command = ["node", "dist/scripts/create-super-admin.js"];
  const printed = runIn("api", ...command, "--additional", "--email", email);
  const link = new URL(/https?:\/\/\S+/.exec(printed)?.[0] ?? "");
  const client = new Client(request, CONSOLE, CONSOLE);
  await client.call("POST", "/api/auth/reset-password", {
    token: link.searchParams.get("token"),
    newPassword: password,
  });
  await client.signIn(email, password);
  return { ...person, secret: await setUpSecondStep(client, password) };
}

/** Sets up the second step of whoever is signed in. The session counts as one with it from then on. */
export async function setUpSecondStep(
  client: Client,
  password: string,
): Promise<string> {
  const { totpURI } = await client.call<{ totpURI: string }>(
    "POST",
    "/api/auth/two-factor/enable",
    { password },
  );
  const secret = secretIn(totpURI);
  await client.call("POST", "/api/auth/two-factor/verify-totp", {
    code: codeOf(secret),
  });
  return secret;
}

/** A new account for a super admin. */
export const newOperator = (): Person => newPerson("Aram Admin");
