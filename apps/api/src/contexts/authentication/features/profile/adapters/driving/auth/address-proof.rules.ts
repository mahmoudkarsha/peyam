import { Injectable, type OnApplicationBootstrap } from "@nestjs/common";
import { AddressProofs } from "@/shared/authentication/address-proofs.js";
import {
  LoginPaths,
  type LoginPathAnswer,
  type LoginPathRequest,
} from "@/shared/authentication/login-paths.js";
import { isPassword } from "@/shared/authentication/login-hooks.js";
import { answerNotBefore } from "../../../../../shared/answer-pace.js";
import { AddressProofService } from "../../../application/address-proof.service.js";
import { PROOF_COOKIE, PROOF_SECONDS } from "../../../domain/sign-up-proof.js";

/** What the addresses of the library do about an address that isn't proven yet. */
@Injectable()
export class AddressProofRules implements OnApplicationBootstrap {
  private readonly started = new WeakMap<LoginPathRequest, number>();

  constructor(
    private readonly paths: LoginPaths,
    private readonly proofs: AddressProofs,
    private readonly service: AddressProofService,
  ) {}

  /** After every `onModuleInit`, so that registration can refuse a sign-up before this gives its answer a cookie. */
  onApplicationBootstrap(): void {
    this.proofs.checkWith(async (link) => {
      const redirectTo = await this.service.open(link);
      return redirectTo === undefined ? undefined : { redirectTo };
    });
    for (const path of ["/sign-up/email", "/request-password-reset"] as const) {
      this.paths.before(path, async (request) => {
        this.started.set(request, Date.now());
        return Promise.resolve(undefined);
      });
    }
    this.paths.after("/sign-up/email", async (request, answer) =>
      this.signedUp(request, answer),
    );
    // Whether an address has an account must not show in how long the answer takes.
    this.paths.after("/request-password-reset", async (request) =>
      this.pace(request),
    );
    this.paths.before("/reset-password", async (request) => {
      const token = resetTokenIn(request);
      // What the library refuses must change nothing.
      if (token !== undefined && isPassword(request.body["newPassword"]))
        await this.service.startReset(token);
      return undefined;
    });
  }

  private async signedUp(
    request: LoginPathRequest,
    { isOk, body, setCookie }: LoginPathAnswer,
  ): Promise<void> {
    // Refused: the same for every address, and nothing was made.
    if (!isOk) return;
    const { email, password, name, callbackURL } = request.body;
    const proof = await this.service.signedUp({
      answeredId: (body as { user: { id: string } }).user.id,
      email: String(email).toLowerCase(),
      password: String(password),
      name: String(name),
      callbackUrl: typeof callbackURL === "string" ? callbackURL : "/",
    });
    setCookie(PROOF_COOKIE, proof, PROOF_SECONDS);
    await this.pace(request);
  }

  private async pace(request: LoginPathRequest): Promise<void> {
    await answerNotBefore(this.started.get(request) ?? Date.now());
  }
}

/** Exactly as the library reads it: an empty one in the body doesn't count. Otherwise a reset could pass without us. */
function resetTokenIn({ body, query }: LoginPathRequest): string | undefined {
  const inBody = body["token"];
  const token = inBody === undefined || inBody === "" ? query["token"] : inBody;
  return typeof token === "string" && token !== "" ? token : undefined;
}
