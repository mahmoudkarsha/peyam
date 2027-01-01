import { Injectable } from "@nestjs/common";
import { AddressProofs } from "./address-proofs.js";
import { LoginChanges } from "./login-changes.js";
import { LoginPaths } from "./login-paths.js";
import { SignUps } from "./sign-ups.js";

/** Everything that features add to the login. A command on the server has none. */
@Injectable()
export class LoginFeatures {
  constructor(
    readonly signUps: SignUps = new SignUps(),
    readonly paths: LoginPaths = new LoginPaths(),
    readonly proofs: AddressProofs = new AddressProofs(),
    readonly changes: LoginChanges = new LoginChanges(),
  ) {}
}
