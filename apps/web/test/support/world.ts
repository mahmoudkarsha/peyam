import {
  getGetRegistrationMockHandler,
  getListSessionsMockHandler,
} from "@newstarters/talk-sdk-api/mocks";
import { http, HttpResponse } from "msw";
import { problem } from "./answers";
import { server } from "./server";

/** The organization of the tests. */
export const SAHEL = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Sahel",
  slug: "sahel",
};

/** A second organization of the same user. */
export const NEWROZ = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "Newroz",
  slug: "newroz",
};

/** Nobody is logged in. */
export function asVisitor(registrationEnabled = false): void {
  server.use(
    http.get("*/v1/me", () => problem(401, "UNAUTHENTICATED")),
    getGetRegistrationMockHandler({ registrationEnabled }),
  );
}

/** What differs from the usual user. */
export interface Situation {
  role?: "OWNER" | "ADMIN" | "MEMBER";
  organizations?: (typeof SAHEL)[];
  /** `null` when none is chosen. */
  active?: string | null;
  twoFactorEnabled?: boolean;
  locale?: "ku" | "ar" | "tr" | "en";
}

/** What `GET /v1/me` answers for somebody. */
export function me({
  role = "OWNER",
  organizations = [SAHEL],
  active,
  twoFactorEnabled = false,
  locale = "en",
}: Situation = {}) {
  return {
    user: {
      id: "44444444-4444-4444-8444-444444444444",
      name: "Rojda Aram",
      email: "rojda@example.test",
      locale,
    },
    organizations: organizations.map((one) => ({ ...one, role })),
    ...(active === null
      ? {}
      : { activeOrganizationId: active ?? organizations[0]?.id }),
    ...(active === null ? {} : { createsGroups: role !== "MEMBER" }),
    superAdmin: false,
    twoFactorEnabled,
  };
}

/** Somebody is logged in, as owner of Sahel unless the test says otherwise. */
export function asUser(situation: Situation = {}): void {
  server.use(
    http.get("*/v1/me", () => HttpResponse.json(me(situation))),
    // The chat of every page: nothing written yet, and no live connection.
    http.get("*/v1/conversations", () =>
      HttpResponse.json({ items: [], changesCursor: "c0" }),
    ),
    http.post("*/v1/live-tickets", () => problem(503, "OVERLOADED")),
    http.get("*/v1/me/contacts", () => HttpResponse.json({ items: [] })),
    // What colleagues see of them: a handle, and no picture and no bio yet.
    http.get("*/v1/me/member-profile", () =>
      HttpResponse.json({
        userId: me(situation).user.id,
        name: me(situation).user.name,
        handle: "rojda",
        role: situation.role ?? "OWNER",
        online: true,
      }),
    ),
    http.get("*/v1/push-settings", () =>
      HttpResponse.json({ webPushEnabled: false, phonePushEnabled: false }),
    ),
    http.get("*/v1/recording-notice", () =>
      HttpResponse.json({ status: "NONE", recordingEnabled: false }),
    ),
    // No call goes on, unless the test says otherwise.
    http.get("*/v1/calls", () => HttpResponse.json({ items: [] })),
    getListSessionsMockHandler({
      items: [
        {
          id: "s1",
          current: true,
          userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/161.0 Safari/537.36",
          ipAddress: "192.0.2.10",
          createdAt: "2026-12-01T08:00:00Z",
          updatedAt: new Date().toISOString(),
        },
        {
          id: "s2",
          current: false,
          createdAt: "2026-11-01T08:00:00Z",
          updatedAt: "2026-11-02T08:00:00Z",
        },
      ],
    }),
  );
}
