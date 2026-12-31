import type { Pool } from "pg";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { RefusedCallerError } from "./refusal.js";
import type { SignUps } from "./sign-ups.js";
import { isOn } from "./switches.js";

/** The header in which our web app sends what the link of an invitation had in it. */
const INVITE_HEADER = "x-invite-token";

/** Ours are shorter. Something longer is no token, and isn't looked up. */
const MAX_TOKEN_LENGTH = 200;

/** The door through which people sign up. It is open for everybody, or only for who was invited (OPS-SWITCH-02). */
export class SignUpDoor {
  constructor(
    private readonly pool: Pool,
    private readonly signUps: SignUps,
  ) {}

  /**
   * @param headers - Of the request that wants to make the account.
   * @throws RefusedCallerError when the door is closed and nobody invited them. Nothing in it says whether the address has an account.
   */
  async refuseClosed(address: string, headers: Headers): Promise<void> {
    if (await isOn(this.pool, "registration")) return;
    const email = address.toLowerCase();
    const inviteToken = tokenIn(headers);
    if (await this.signUps.isInvited({ email, inviteToken })) return;
    throw new RefusedCallerError(
      ErrorCode.REGISTRATION_DISABLED,
      "Nobody can sign up at the moment.",
    );
  }
}

function tokenIn(headers: Headers): string | undefined {
  const token = headers.get(INVITE_HEADER) ?? "";
  return token === "" || token.length > MAX_TOKEN_LENGTH ? undefined : token;
}
