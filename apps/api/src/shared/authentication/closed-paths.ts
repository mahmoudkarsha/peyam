/**
 * Addresses of Better Auth that nobody may call from outside: what goes around our own endpoints, with our rules and the audit log
 * (OPS-SETUP-02a, OPS-CUST-03b), such as everything about organizations, members and invitations; what would let a super admin in as
 * somebody else (ADR 0006); and what none of our apps needs. Better Auth has no wildcard, so every one is written out. What is on neither
 * list is refused too (`open-paths.ts`), and a test finds it.
 */
export const CLOSED_PATHS = [
  "/organization/create",
  "/organization/delete",
  "/organization/update",
  "/organization/leave",
  "/organization/check-slug",
  "/organization/get-organization",
  "/organization/get-full-organization",
  "/organization/list-members",
  "/organization/get-active-member",
  "/organization/get-active-member-role",
  "/organization/remove-member",
  "/organization/update-member-role",
  "/organization/has-permission",
  // An invitation is a link with a secret, and not an ID.
  "/organization/invite-member",
  "/organization/accept-invitation",
  "/organization/cancel-invitation",
  "/organization/reject-invitation",
  "/organization/list-invitations",
  "/organization/list-user-invitations",
  "/organization/get-invitation",
  "/admin/set-role",
  "/admin/get-user",
  "/admin/create-user",
  "/admin/update-user",
  "/admin/list-users",
  "/admin/list-user-sessions",
  "/admin/unban-user",
  "/admin/ban-user",
  "/admin/impersonate-user",
  "/admin/stop-impersonating",
  "/admin/revoke-user-session",
  "/admin/revoke-user-sessions",
  "/admin/remove-user",
  "/admin/set-user-password",
  "/admin/has-permission",
  // An account is deleted by our own endpoint, which also looks after its organizations.
  "/delete-user",
  "/delete-user/callback",
  "/change-email",
  // It does nothing but say whether a password is right.
  "/verify-password",
  "/update-user",
  "/update-session",
  // Their answers have the secrets of the sessions in them.
  "/list-sessions",
  "/revoke-session",
  "/revoke-sessions",
  "/revoke-other-sessions",
  // There is only the login with a password.
  "/sign-in/social",
  "/callback/:id",
  "/link-social",
  "/unlink-account",
  "/list-accounts",
  "/get-access-token",
  "/refresh-token",
  "/account-info",
  // A second factor by email is no second factor for whoever can read the emails that reset the password.
  "/two-factor/send-otp",
  "/two-factor/verify-otp",
];
