import { http, HttpResponse, type HttpHandler } from "msw";

/** A member of Sahel, as the people who manage members see them. */
export function member(change: object = {}) {
  return {
    userId: "55555555-5555-4555-8555-555555555555",
    name: "Dilan Ferat",
    handle: "dilan",
    email: "dilan@example.test",
    role: "MEMBER",
    online: false,
    lastSeenAt: "2026-12-01T08:00:00Z",
    createsGroups: false,
    joinedAt: "2026-11-01T08:00:00Z",
    ...change,
  };
}

export const SETTINGS = {
  singleDevice: false,
  maxUploadSizeBytes: 100 * 1024 * 1024,
  callsEnabled: true,
  videoEnabled: true,
  groupCallsEnabled: true,
  screenSharingEnabled: true,
  maxCallParticipants: 20,
  recordingEnabled: false,
  recordingRetentionDays: null,
  groupCallsAvailable: true,
  recordingAvailable: true,
};

/** What the pages of the administration ask for. */
export function administrationAnswers(): HttpHandler[] {
  return [
    http.get("*/v1/organization-overview", () =>
      HttpResponse.json({
        memberCount: 3,
        onlineMemberCount: 1,
        conversationCount: 4,
        messageCountLastDay: 12,
        storage: { usedBytes: 900, limitBytes: 1000, level: "NEARLY_FULL" },
      }),
    ),
    http.get("*/v1/members", () =>
      HttpResponse.json({
        items: [
          member(),
          member({
            userId: "44444444-4444-4444-8444-444444444444",
            name: "Rojda Aram",
            email: "rojda@example.test",
            role: "OWNER",
            online: true,
            createsGroups: true,
          }),
        ],
      }),
    ),
    http.get("*/v1/organization-invitations", () =>
      HttpResponse.json({
        items: [
          {
            id: "66666666-6666-4666-8666-666666666666",
            email: "nu@example.test",
            role: "ADMIN",
            locale: "en",
            status: "EXPIRED",
            invitedBy: { id: "u", name: "Rojda Aram" },
            expiresAt: "2026-12-01T08:00:00Z",
            createdAt: "2026-11-01T08:00:00Z",
          },
        ],
      }),
    ),
    http.get("*/v1/organization-settings", () => HttpResponse.json(SETTINGS)),
    http.get("*/v1/audit-log-entries", () =>
      HttpResponse.json({
        items: [
          {
            id: "77777777-7777-4777-8777-777777777777",
            actorType: "USER",
            actorEmail: "rojda@example.test",
            action: "member.removed",
            metadata: {},
            ip: "192.0.2.1",
            createdAt: "2026-12-01T08:00:00Z",
          },
        ],
      }),
    ),
  ];
}
