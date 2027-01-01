import { http, HttpResponse } from "msw";
import { administrationAnswers } from "./administration";
import { DILAN, GROUP_ID, ME, PAIR_ID } from "./calls";
import { server } from "./server";

export const RECORDING_ID = "e5e5e5e5-e5e5-4e5e-8e5e-e5e5e5e5e5e5";

const recording = (id: string, change: object) => ({
  id,
  callId: "c1",
  conversationId: PAIR_ID,
  conversationType: "DIRECT",
  video: true,
  startedBy: DILAN,
  participants: [DILAN, ME],
  status: "READY",
  startedAt: "2026-12-30T10:00:00Z",
  ...change,
});

/** What the app asked for about recordings: the addresses, and the bodies of what changes something. */
export interface Asked {
  lists: URLSearchParams[];
  links: unknown[];
  deleted: string[];
}

/** A ready recording, one that is being made, and a failed one. */
export function withRecordings(): Asked {
  const asked: Asked = { lists: [], links: [], deleted: [] };
  server.use(
    ...administrationAnswers(),
    http.get("*/v1/recordings", ({ request }) => {
      const { searchParams } = new URL(request.url);
      asked.lists.push(searchParams);
      const items = [
        recording(RECORDING_ID, {
          durationSeconds: 200,
          contentType: "video/mp4",
          sizeBytes: 5_000_000,
          expiresAt: "2027-01-30T10:00:00Z",
        }),
        recording("r2", {
          status: "RECORDING",
          conversationId: GROUP_ID,
          conversationType: "GROUP",
          conversationName: "Team",
          startedAt: "2026-12-29T10:00:00Z",
        }),
        recording("r3", {
          status: "FAILED",
          startedAt: "2026-12-28T10:00:00Z",
        }),
      ];
      const status = searchParams.get("status");
      return HttpResponse.json({
        items: items.filter((one) => status === null || one.status === status),
      });
    }),
    http.post("*/v1/recordings/:id/links", async ({ request }) => {
      asked.links.push(await request.json());
      return HttpResponse.json({
        url: `https://files.test/secret-${asked.links.length}`,
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      });
    }),
    http.delete("*/v1/recordings/:id", ({ params }) => {
      asked.deleted.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
    http.get("*/v1/recording-accesses", ({ request }) => {
      asked.lists.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        items: [
          {
            id: "a1",
            recordingId: RECORDING_ID,
            person: DILAN,
            action: "PLAY",
            createdAt: "2026-12-31T10:00:00Z",
          },
        ],
      });
    }),
  );
  return asked;
}
