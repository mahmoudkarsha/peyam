import { randomInt, randomUUID } from "node:crypto";

/** Somebody with an account. */
export interface Person {
  name: string;
  email: string;
  password: string;
  /** What their colleagues find them by. */
  handle: string;
  /**
   * The address of their computer on the internet. The gateway believes the one that the caller names (compose.e2e.yml), so the
   * limits for one address count for each person alone. These are kept for tests (RFC 2544).
   */
  address: string;
}

/** Somebody new, with an address that no other test has. */
export function newPerson(name = "Cleo Customer"): Person {
  const [first = ""] = name.toLowerCase().split(" ");
  const plain = first.normalize("NFD").replaceAll(/[^a-z]/g, "");
  const handle = `${plain}-${randomUUID().slice(0, 8)}`;
  return {
    name,
    email: `${handle}@example.test`,
    password: `a-long-enough-password-${randomUUID().slice(0, 8)}`,
    handle,
    address: `198.${String(randomInt(18, 20))}.${String(randomInt(256))}.${String(randomInt(1, 255))}`,
  };
}

/** The headers that say whose computer it is. */
export const from = ({ address }: Person): Record<string, string> => ({
  "x-forwarded-for": address,
});
