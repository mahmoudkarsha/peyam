import { DEFAULT_LOCALE } from "@/shared/languages/locale.js";

const times = { createdAt: "created_at", updatedAt: "updated_at" };

/** The names that Better Auth's tables and columns have in our database (DATA-NAME). */
export const LOGIN_TABLES = {
  session: {
    modelName: "sessions",
    fields: {
      ...times,
      userId: "user_id",
      expiresAt: "expires_at",
      ipAddress: "ip_address",
      userAgent: "user_agent",
    },
  },
  account: {
    modelName: "accounts",
    fields: {
      ...times,
      userId: "user_id",
      accountId: "account_id",
      providerId: "provider_id",
      accessToken: "access_token",
      refreshToken: "refresh_token",
      idToken: "id_token",
      accessTokenExpiresAt: "access_token_expires_at",
      refreshTokenExpiresAt: "refresh_token_expires_at",
    },
  },
  verification: {
    modelName: "verifications",
    fields: { ...times, expiresAt: "expires_at" },
  },
};

/** The table of people, with our own columns. */
export const USER_TABLE = {
  modelName: "users",
  fields: { ...times, emailVerified: "email_verified" },
  additionalFields: {
    mustChangePassword: {
      type: "boolean",
      fieldName: "must_change_password",
      defaultValue: false,
      input: false, // or users could switch it off themselves
    },
    // The language of their emails and apps. The hook around the sign-up fills it in, and refuses one that we don't have.
    locale: { type: "string", required: true, defaultValue: DEFAULT_LOCALE },
  },
} as const;

/** The columns of the plugin for administrators. */
export const ADMIN_COLUMNS = {
  user: { fields: { banReason: "ban_reason", banExpires: "ban_expires_at" } },
  session: { fields: { impersonatedBy: "impersonated_by" } },
};

/** The table and the column of the plugin for a second factor. */
export const TWO_FACTOR_TABLES = {
  user: { fields: { twoFactorEnabled: "two_factor_enabled" } },
  twoFactor: {
    modelName: "two_factors",
    fields: {
      userId: "user_id",
      backupCodes: "backup_codes",
      failedVerificationCount: "failed_verification_count",
      lockedUntil: "lock_ends_at",
    },
  },
};

/** The tables of the plugin for organizations. */
export const ORGANIZATION_TABLES = {
  session: { fields: { activeOrganizationId: "active_organization_id" } },
  organization: {
    modelName: "organizations",
    fields: times,
    additionalFields: {
      customerId: {
        type: "string",
        fieldName: "customer_id",
        required: true,
        input: false, // only our own code says who pays (OPS-06a)
      },
    },
  },
  member: {
    modelName: "members",
    fields: { ...times, organizationId: "organization_id", userId: "user_id" },
  },
  invitation: {
    modelName: "invitations",
    fields: {
      ...times,
      organizationId: "organization_id",
      inviterId: "inviter_id",
      expiresAt: "expires_at",
    },
  },
} as const;
