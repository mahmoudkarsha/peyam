import { http, HttpResponse } from "msw";
import { server } from "./server";

/** What differs from the usual super admin. */
export interface Situation {
  role?: "super-admin" | "user";
  twoFactorEnabled?: boolean;
}

/** Nobody is logged in: the login answers `null` then. */
export function asVisitor(): void {
  server.use(http.get("*/api/auth/get-session", () => HttpResponse.json(null)));
}

/** A super admin with a second step is logged in, unless the test says otherwise. */
export function asSuperAdmin({
  role = "super-admin",
  twoFactorEnabled = true,
}: Situation = {}): void {
  server.use(
    http.get("*/api/auth/get-session", () =>
      HttpResponse.json({
        session: { id: "s1", userId: "u1", expiresAt: "2099-01-01T00:00:00Z" },
        user: {
          id: "u1",
          name: "Azad Demir",
          email: "azad@example.test",
          role,
          twoFactorEnabled,
        },
      }),
    ),
  );
}
