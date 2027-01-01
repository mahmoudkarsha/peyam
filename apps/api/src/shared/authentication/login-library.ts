import { type Auth, type AuthSettings, createAuth } from "./auth.js";

/** Better Auth for the whole app, with a name that Nest can ask for. */
export class LoginLibrary {
  readonly auth: Auth;

  constructor(settings: AuthSettings) {
    this.auth = createAuth(settings);
  }
}
