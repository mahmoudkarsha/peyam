import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "../../../src/app/providers";
import { createQueryClient } from "../../../src/app/query-client";
import { CallButtons, CallMessage } from "../../../src/features/calls";
import {
  DILAN,
  named,
  PAIR_ID,
  withConversations,
  withDevices,
  withLive,
} from "../../support/calls";
import { problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

vi.mock(import("../../../src/shared/live/connection"), async (original) => ({
  ...(await original()),
  openLiveConnection: (await import("../../support/calls")).openFakeLive,
}));

const TARGET = {
  conversationId: PAIR_ID,
  title: "Dilan Ferat",
  isGroup: false,
  other: DILAN,
};

const pastCall = (id: string, name: string) => ({
  id,
  endedAt: "2026-12-30T10:00:00Z",
  startedBy: DILAN,
  call: {
    callId: PAIR_ID,
    video: false,
    outcome: "MISSED",
    durationSeconds: 0,
    recorded: false,
  },
  conversation: { id: PAIR_ID, type: "GROUP", name },
});

beforeEach(() => {
  withDevices();
  withLive();
  asUser();
  withConversations();
});

describe("the page of the calls", () => {
  it("shows the past ones, and only the missed ones on request", async () => {
    const { user, address } = openApp("/calls");
    await screen.findByText("Missed voice call");
    expect(screen.getByText(/^Video call/)).toHaveTextContent("3:20");
    await user.click(screen.getByRole("switch", { name: "Only missed calls" }));
    expect(await screen.findByText("Missed voice call")).toBeVisible();
    expect(screen.queryByText(/^Video call/)).toBeNull();
    expect(address()).toBe("/calls?missed=true");
  });

  it("loads more at the end of the list", async () => {
    server.use(
      http.get("*/v1/past-calls", ({ request }) => {
        const isFirst = !new URL(request.url).searchParams.has("cursor");
        return HttpResponse.json(
          isFirst
            ? { items: [pastCall("m1", "Older")], nextCursor: "next" }
            : { items: [pastCall("m2", "Oldest")] },
        );
      }),
    );
    const { user } = openApp("/calls");
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await screen.findByText("Oldest");
    expect(screen.getByText("Older")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("says when there are none", async () => {
    server.use(
      http.get("*/v1/past-calls", () => HttpResponse.json({ items: [] })),
    );
    openApp("/calls");
    await screen.findByText("No calls yet");
  });

  it("offers to try again when they can't be loaded", async () => {
    server.use(
      http.get("*/v1/past-calls", () => problem(500, "INTERNAL_ERROR")),
    );
    openApp("/calls");
    await screen.findByRole("button", { name: /again/i });
  });
});

describe("what other features show", () => {
  const show = (element: React.ReactNode) => {
    render(<Providers client={createQueryClient()}>{element}</Providers>);
  };
  const message = {
    id: "m1",
    number: 1,
    type: "CALL",
    sender: DILAN,
    call: {
      video: false,
      outcome: "MISSED",
      durationSeconds: 0,
      recorded: true,
    },
    createdAt: "2026-12-30T10:00:00Z",
    changedAt: "2026-12-30T10:00:00Z",
  } as never;

  it("the message of a call, with its button", async () => {
    show(<CallMessage message={message} isOwn={false} target={TARGET} />);
    await screen.findByRole("button", { name: named("Call Dilan Ferat") });
    expect(screen.getByText("Missed voice call")).toBeVisible();
    expect(screen.getByText("Recorded")).toBeVisible();
  });

  it("the buttons of a conversation, without video where it isn't allowed", async () => {
    withConversations({ videoEnabled: false });
    show(<CallButtons target={TARGET} />);
    await screen.findByRole("button", { name: "Voice call" });
    expect(screen.queryByRole("button", { name: "Video call" })).toBeNull();
  });

  it.each([
    ["calls are switched off", { callsEnabled: false }, TARGET, false],
    [
      "calls of groups are switched off",
      { groupCallsEnabled: false },
      { ...TARGET, isGroup: true },
      false,
    ],
    ["it is a channel", {}, { ...TARGET, isGroup: true }, true],
  ])("no buttons when %s", async (_, settings, target, isChannel) => {
    withConversations(settings);
    const answered = new Promise((resolve) => {
      server.events.on("response:mocked", resolve);
    });
    show(
      <>
        <CallButtons target={target} isChannel={isChannel} />
        <p>end</p>
      </>,
    );
    await answered;
    await screen.findByText("end");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
