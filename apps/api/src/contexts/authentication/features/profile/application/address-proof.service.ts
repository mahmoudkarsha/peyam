import { randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import {
  AddressLinks,
  type ConfirmationLink,
} from "@/shared/authentication/address-proofs.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  emptyProof,
  isOutdated,
  isProof,
  passwordPage,
  PROOF_COOKIE,
  proofOf,
} from "../domain/sign-up-proof.js";
import { UnconfirmedAccounts } from "./ports/unconfirmed-accounts.js";

/** Asks Nest for what the proof of a sign-up is made with. */
export const PROOF_SETTINGS = Symbol("What the proof of a sign-up needs");

/** The secret of the proof, and the address of our web app. */
export interface ProofSettings {
  readonly secret: string;
  readonly webOrigin: string;
}

/** A sign-up that the library has answered. */
export interface SignUp {
  /** The ID in the answer: of the new account, or made up when the address has one already. */
  readonly answeredId: string;
  readonly email: string;
  readonly password: string;
  readonly name: string;
  readonly callbackUrl: string;
}

/** Makes sure that only the owner of a mailbox gets an account with its address. */
@Injectable()
export class AddressProofService {
  constructor(
    private readonly accounts: UnconfirmedAccounts,
    private readonly links: AddressLinks,
    private readonly uow: UnitOfWork,
    @Inject(PROOF_SETTINGS) private readonly settings: ProofSettings,
  ) {}

  /**
   * What the browser of a sign-up keeps. An address that waits for confirmation gets the new password and a new link; an account in use
   * stays as it is. All three look the same from outside, so the password is hashed for every one of them.
   */
  async signedUp(signUp: SignUp): Promise<string> {
    const passwordHash = await this.links.hashPassword(signUp.password);
    const found = await this.uow.run(async () => {
      const own = await this.accounts.passwordHashOf(signUp.answeredId);
      if (own !== undefined)
        return { proof: this.proof(signUp.answeredId, own) };
      return this.signedUpAgain(signUp, passwordHash);
    });
    if (found.again !== undefined)
      await this.links.sendConfirmation(
        { id: found.again, email: signUp.email },
        signUp.callbackUrl,
      );
    return found.proof ?? emptyProof();
  }

  /** Nothing when the link may confirm the address, or else where the browser goes instead. */
  async open(link: ConfirmationLink): Promise<string | undefined> {
    return this.uow.run(async () => {
      const account = await this.accounts.lock(link.userId);
      if (account === undefined) return undefined;
      const { passwordHash, passwordChangedAt } = account;
      if (
        passwordChangedAt !== undefined &&
        isOutdated(link.issuedAt, passwordChangedAt)
      )
        return this.deadLink(link.callbackUrl);
      if (
        passwordHash !== undefined &&
        isProof(link.cookie(PROOF_COOKIE), this.proof(account.id, passwordHash))
      ) {
        await this.accounts.removeAccessButPassword(account.id);
        await this.accounts.claim(account.id);
        return undefined;
      }
      const token = randomBytes(24).toString("base64url");
      await this.accounts.addResetToken(account.id, token);
      return passwordPage(this.settings.webOrigin, link.callbackUrl, token);
    });
  }

  /**
   * Before the library resets a password. Whoever has the link reads the mailbox, so what others may have made or stolen ends here, in one
   * step: all sessions. In an account whose address nobody had proven also the password and everything else, and the
   * address is proven now.
   *
   * It is done before the new password and not after it: when the app stops in between, nobody has the old access, and the owner of the
   * mailbox tries again.
   */
  async startReset(token: string): Promise<void> {
    await this.uow.run(async () => {
      const userId = await this.accounts.userOfResetToken(token);
      if (userId === undefined) return;
      if (!(await this.accounts.isUnproven(userId))) {
        await this.accounts.endSessions(userId);
        return;
      }
      await this.accounts.removePassword(userId);
      await this.accounts.removeAccessButPassword(userId);
      await this.accounts.confirm(userId);
    });
  }

  private async signedUpAgain(
    { email, name }: SignUp,
    passwordHash: string,
  ): Promise<{ proof?: string; again?: string }> {
    const userId = await this.accounts.findByEmail(email);
    if (userId === undefined) return {};
    if ((await this.accounts.lock(userId)) === undefined) return {};
    if (await this.accounts.isClaimed(userId)) return {};
    const wanted = { passwordHash, name, at: new Date() };
    // Only who chose the stored password gets its proof.
    return (await this.accounts.replacePassword(userId, wanted))
      ? { proof: this.proof(userId, passwordHash), again: userId }
      : { again: userId };
  }

  private proof(userId: string, passwordHash: string): string {
    return proofOf(this.settings.secret, userId, passwordHash);
  }

  private deadLink(callbackUrl: string | undefined): string {
    const page = new URL(callbackUrl ?? "/", this.settings.webOrigin);
    page.searchParams.set("error", "INVALID_TOKEN");
    return page.href;
  }
}
