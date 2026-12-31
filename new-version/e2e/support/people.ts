import { randomUUID } from "node:crypto";
import { type APIRequestContext, expect } from "@playwright/test";
import { API, WEB } from "../addresses.config.ts";
import { linkInEmail } from "./mail.ts";

/** Somebody with an account. */
export interface Person {
  name: string;
  email: string;
  password: string;
}

/** Somebody new, with an address that no other test has. */
export function newPerson(): Person {
  return {
    name: "Cleo Customer",
    email: `${randomUUID()}@example.test`,
    password: "a-long-enough-password",
  };
}

/** Makes an account through the API and opens the link in the email. After that, `request` is logged in. */
export async function signUp(
  request: APIRequestContext,
  person: Person,
): Promise<void> {
  // The login has a limit for each address (AUTHN-07d), and all tests come from this one. So a 429 only means: later.
  await expect(async () => {
    const answer = await request.post(`${API}/api/auth/sign-up/email`, {
      headers: { Origin: WEB },
      data: person,
    });
    expect(answer.status()).toBe(200);
  }).toPass({ intervals: [1000, 3000, 5000], timeout: 40_000 });
  await request.get(await linkInEmail(request, person.email));
}
