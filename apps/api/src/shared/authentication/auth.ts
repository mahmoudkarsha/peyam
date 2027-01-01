import { randomUUIDv7 } from "node:crypto";
import {
  memberAc,
  memberRoles,
  personAc,
  personRoles,
} from "@newstarters/talk-authorization";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { admin, bearer, organization, twoFactor } from "better-auth/plugins";
import type { Pool } from "pg";
import type { AddressProofs } from "./address-proofs.js";
import { CLOSED_PATHS } from "./closed-paths.js";
import { databaseRules } from "./database-rules.js";
import type { LoginFeatures } from "./login-features.js";
import type { LoginSecrets } from "./login-secrets.js";
import {
  loginHooks,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "./login-hooks.js";
import { logMessage } from "./log-message.js";
import type { Login } from "./organization-roles.js";
import { PathGuard } from "./path-guard.js";
import { SignUpDoor } from "./sign-up-door.js";
import {
  ADMIN_COLUMNS,
  LOGIN_TABLES,
  ORGANIZATION_TABLES,
  TWO_FACTOR_TABLES,
  USER_TABLE,
} from "./tables.js";

/** How long somebody stays logged in on a device that they don't use. Every day of use starts it again. */
const SESSION_SECONDS = 30 * 86_400;
/** The header in which Better Auth gets the visitor's address from us. What a visitor writes into it is thrown away. */
export const CLIENT_ADDRESS_HEADER = "x-client-address";

/** Sends the emails of the login. None of them is waited for: that would tell strangers which addresses have an account. */
export interface LoginMail {
  confirmAddress: (userId: string, url: string) => void;
  resetPassword: (userId: string, url: string) => void;
}

/** Counts how often somebody tries, for all copies of the app together. */
export type LoginLimits = NonNullable<
  NonNullable<BetterAuthOptions["rateLimit"]>["customStorage"]
>;

/** What the login needs to know. */
export interface AuthSettings {
  /** What the platform is called, also in authenticator apps. */
  readonly platformName: string;
  /** The backend's public address. */
  readonly publicUrl: string;
  /** The addresses of our web apps. */
  readonly ourOrigins: readonly string[];
  readonly secrets: LoginSecrets;
  readonly securityEventsKey: string;
  /**
   * The library's own connections. It holds one while it makes an account, and our rules run in the middle of that: from the
   * same pool, a few people who sign up at once would wait for each other forever.
   */
  readonly libraryPool: Pool;
  /** For the questions of our own rules. */
  readonly pool: Pool;
  readonly mail: LoginMail;
  /** The rules that features add. */
  readonly features: LoginFeatures;
  /** Without it, each process counts alone: enough for a command on the server. */
  readonly limits?: LoginLimits;
}

/** Better Auth: who the people are, their organizations and their sessions. Only with an email address and a password. */
export function createAuth(settings: AuthSettings) {
  const { pool, mail, features } = settings;
  const { signUps, paths, proofs, changes } = features;
  const findLogin = async (headers: Headers): Promise<Login | null> =>
    auth.api.getSession({ headers });
  const guard = new PathGuard(pool, findLogin);
  const door = new SignUpDoor(pool, signUps);
  const { securityEventsKey } = settings;
  const auth = betterAuth({
    ...LOGIN_TABLES,
    user: USER_TABLE,
    session: { ...LOGIN_TABLES.session, expiresIn: SESSION_SECONDS },
    appName: settings.platformName,
    baseURL: settings.publicUrl,
    secret: settings.secrets.first,
    ...(settings.secrets.later.length > 0 && {
      secrets: [...settings.secrets.later],
    }),
    trustedOrigins: [...settings.ourOrigins],
    database: settings.libraryPool,
    telemetry: { enabled: false },
    disabledPaths: [...CLOSED_PATHS],
    advanced: {
      database: { generateId: () => randomUUIDv7() },
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      requireEmailVerification: true, // AUTHN-08c
      revokeSessionsOnPasswordReset: true, // AUTHN-06b
      customSyntheticUser: userThatIsNone,
      sendResetPassword: sender((id, url) => {
        mail.resetPassword(id, url);
      }),
    },
    emailVerification: confirmationBy(mail, proofs),
    rateLimit: loginLimits(settings.limits),
    logger: { log: logMessage },
    onAPIError: { throw: true }, // `loginAnswer` answers what the library has no answer for
    plugins: [...plugins(settings.platformName)],
    databaseHooks: databaseRules({ pool, door, signUps, changes }),
    hooks: loginHooks({ guard, door, paths, securityEventsKey }),
  });
  return auth;
}

/** How an address is confirmed: by the link in an email, and only when the feature that knows who signed up agrees. */
function confirmationBy(mail: LoginMail, proofs: AddressProofs) {
  return {
    sendOnSignUp: true,
    sendOnSignIn: true, // whoever lost the first email gets another one
    autoSignInAfterVerification: true,
    sendVerificationEmail: sender((id, url) => {
      mail.confirmAddress(id, url);
    }),
    beforeEmailVerification: async (
      { id }: { id: string },
      request: Request | undefined,
    ) => proofs.beforeConfirmation(id, request),
  };
}

/** Organizations, members and invitations are changed by our own endpoints: `closed-paths.ts` says why. */
function plugins(platformName: string) {
  return [
    // Phones send their session in a header. Without its signature, whoever reads the table of the sessions could use one.
    bearer({ requireSignature: true }),
    admin({
      ac: personAc,
      roles: personRoles,
      adminRoles: ["super-admin"], // OPS-02a
      schema: ADMIN_COLUMNS,
    }),
    organization({
      ac: memberAc,
      roles: memberRoles,
      schema: ORGANIZATION_TABLES,
      creatorRole: "owner",
      disableOrganizationDeletion: true,
    }),
    twoFactor({ issuer: platformName, schema: TWO_FACTOR_TABLES }),
  ] as const;
}

/**
 * What a sign-up with an address that has an account is answered with. It has the fields of a new account, in their order and with their
 * first values, or the answer would say which addresses have one.
 */
function userThatIsNone({
  coreFields,
  additionalFields,
  id,
}: {
  coreFields: object;
  additionalFields: object;
  id: string;
}) {
  const byPlugins = {
    role: "user",
    banned: false,
    banReason: null,
    banExpires: null,
    twoFactorEnabled: false,
  };
  return { ...coreFields, ...byPlugins, ...additionalFields, id };
}

/** For one address of a visitor. The strict ones are where somebody could guess, or make us send emails (SEC-HTTP-07a). */
function loginLimits(
  customStorage: LoginLimits | undefined,
): BetterAuthOptions["rateLimit"] {
  return {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/*": { window: 60, max: 5 },
      "/sign-up/*": { window: 60, max: 5 },
      "/request-password-reset": { window: 300, max: 3 },
      "/reset-password": { window: 300, max: 5 },
      "/send-verification-email": { window: 300, max: 3 },
      "/two-factor/*": { window: 60, max: 10 },
    },
    ...(customStorage === undefined ? {} : { customStorage }),
  };
}

/** The library wants a promise. Nobody waits for the email itself. */
function sender(send: (userId: string, url: string) => void) {
  return ({ user, url }: { user: { id: string }; url: string }) => {
    send(user.id, url);
    return Promise.resolve();
  };
}

/** What {@link createAuth} makes. */
export type Auth = ReturnType<typeof createAuth>;

/** Asks Nest for the connections of our own rules around the login. */
export const AUTH_POOL = Symbol("The connections of the login's rules");
/** Asks Nest for those that only Better Auth uses. */
export const LIBRARY_POOL = Symbol("Better Auth's connections");
