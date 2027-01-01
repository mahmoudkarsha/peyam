import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { problem } from "../../support/answers";
import { DILAN } from "../../support/calls";
import { openApp } from "../../support/open-app";
import { RECORDING_ID, withRecordings } from "../../support/recordings";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

const DELETED = "d0d0d0d0-d0d0-4d0d-8d0d-d0d0d0d0d0d0";

beforeEach(() => {
  asUser();
  withRecordings();
});

describe("which recording was opened", () => {
  it("names the conversation and the time, and keeps the ID of a deleted one", async () => {
    server.use(
      http.get("*/v1/recording-accesses", () =>
        HttpResponse.json({
          items: [RECORDING_ID, DELETED].map((recordingId, at) => ({
            id: `a${String(at)}`,
            recordingId,
            person: DILAN,
            action: "PLAY",
            createdAt: "2026-12-31T10:00:00Z",
          })),
        }),
      ),
      http.get("*/v1/recordings/:id", ({ params }) =>
        params["id"] === RECORDING_ID
          ? HttpResponse.json({
              id: RECORDING_ID,
              conversationName: "Harvest",
              participants: [],
              startedAt: "2026-12-30T10:00:00Z",
            })
          : problem(404, "RECORDING_NOT_FOUND"),
      ),
    );
    openApp("/recordings/accesses");
    const named = await screen.findByRole("button", {
      name: /Harvest.* · 30 Dec 2026/,
    });
    expect(named.closest("td")).toHaveTextContent(/Harvest.*30 Dec 2026/);
    expect(screen.getByRole("button", { name: /d0d0d0d0/ })).toHaveTextContent(
      "d0d0d0d0",
    );
  });

  it("says in the list whether a call was by voice or with video", async () => {
    openApp("/recordings");
    await screen.findAllByRole("button", { name: /^More for/ });
    const [, ready] = screen.getAllByRole("row");
    expect(within(ready as HTMLElement).getByText("Video call")).toHaveClass(
      "sr-only",
    );
  });
});
