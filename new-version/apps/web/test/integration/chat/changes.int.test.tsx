import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  administrationAnswers,
  member,
  SETTINGS,
} from "../../support/administration";
import { problem } from "../../support/answers";
import { aChat, group, GROUP_ID, ME } from "../../support/chat";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { sockets } from "../../support/socket";
import { asUser, me } from "../../support/world";

vi.mock("socket.io-client", () => import("../../support/socket"));

/** The live connection comes up once a ticket is given. */
function withTicket() {
  server.use(
    http.post("*/v1/live-tickets", () =>
      HttpResponse.json(
        {
          url: "http://live.test",
          ticket: "t1",
          expiresAt: "2030-01-01T00:00:00Z",
        },
        { status: 201 },
      ),
    ),
    http.get("*/v1/changes", () =>
      HttpResponse.json({
        conversations: [],
        messages: [],
        removedConversationIds: [],
        nextCursor: "c1",
        hasMore: false,
      }),
    ),
  );
}

async function goOnline() {
  await waitFor(() => {
    expect(sockets.at(-1)).toBeDefined();
  });
  const socket = sockets.at(-1) as (typeof sockets)[number];
  act(() => {
    socket.receive("READY");
  });
  return socket;
}

beforeEach(() => {
  sockets.length = 0;
});

describe("while the app is open", () => {
  it("a role that changed takes the administration away", async () => {
    asUser();
    server.use(...administrationAnswers());
    const { user } = openApp("/administration/members");
    expect(await screen.findByText("Dilan Ferat")).toBeInTheDocument();

    // Somebody made the owner a member.
    server.use(
      http.get("*/v1/me", () => HttpResponse.json(me({ role: "MEMBER" }))),
      http.get("*/v1/members", () => problem(403, "FORBIDDEN")),
    );
    await user.type(screen.getByRole("searchbox"), "di");

    await waitFor(() => {
      expect(screen.queryByText("Dilan Ferat")).not.toBeInTheDocument();
    });
    expect(
      await screen.findByText("There is nothing here"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Administration" }),
    ).not.toBeInTheDocument();
  });

  it("a role in a group changes what may be done there", async () => {
    aChat({ conversations: [group({ type: "CHANNEL" })], messages: [] });
    withTicket();
    openApp(`/chats/${GROUP_ID}`);
    const socket = await goOnline();
    expect(
      await screen.findByRole("textbox", { name: "Write a message…" }),
    ).toBeInTheDocument();

    act(() => {
      socket.receive("CONVERSATION_CHANGED", {
        conversation: group({ type: "CHANNEL", myRole: "MEMBER" }),
      });
    });
    expect(
      await screen.findByText("Only channel admins can post here."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Write a message…" }),
    ).toBeNull();
  });

  it("a suspended organization is said, and the connection stays closed", async () => {
    aChat();
    withTicket();
    openApp("/chats");
    const socket = await goOnline();
    await screen.findByText("Dilan Azad");

    act(() => {
      socket.receive("ENDED", { reason: "ORGANIZATION_SUSPENDED" });
      socket.drop();
    });

    expect(
      await screen.findAllByText("Your organization is suspended."),
    ).not.toHaveLength(0);
    expect(sockets).toHaveLength(1);
    expect(socket.isClosed).toBe(true);
  });

  it("a suspension that only a refusal tells is said on every page", async () => {
    asUser();
    server.use(...administrationAnswers());
    const { user } = openApp("/administration/members");
    await screen.findByText("Dilan Ferat");

    server.use(
      http.get("*/v1/members", () => problem(403, "ORGANIZATION_SUSPENDED")),
    );
    await user.type(screen.getByRole("searchbox"), "di");

    expect(
      await screen.findByText("Your organization is suspended."),
    ).toBeInTheDocument();
    // The area of the calls has an alert of its own, which is empty.
    const text = await screen.findByText("This couldn't be loaded.");
    expect(text.closest("[role=alert]")).toBeInTheDocument();
  });

  it("the administration follows the live connection", async () => {
    asUser();
    server.use(
      ...administrationAnswers(),
      http.get("*/v1/members", () =>
        HttpResponse.json({ items: [member({ userId: ME.userId })] }),
      ),
    );
    withTicket();
    const { user } = openApp("/administration/settings");
    const socket = await goOnline();
    const calls = await screen.findByRole("switch", { name: "Calls" });
    expect(calls).toBeChecked();

    // What is typed stays, what somebody else changed is shown.
    const upload = screen.getByRole("spinbutton", {
      name: "Largest upload (MiB)",
    });
    await user.clear(upload);
    await user.type(upload, "7");
    act(() => {
      socket.receive("ORGANIZATION_SETTINGS_CHANGED", {
        settings: { ...SETTINGS, callsEnabled: false },
      });
    });
    await waitFor(() => {
      expect(calls).not.toBeChecked();
    });
    expect(upload).toHaveValue(7);

    act(() => {
      socket.receive("RECORDING_NOTICE_CHANGED", {
        notice: {
          status: "PENDING",
          recordingEnabled: true,
          changedAt: "2026-12-01T08:00:00Z",
        },
      });
    });
    expect(
      await screen.findByRole("alertdialog", {
        name: "Calls are now recorded",
      }),
    ).toBeInTheDocument();
  });

  it("loads the members and the invitations again when the server says they changed", async () => {
    asUser();
    let joined = false;
    server.use(
      http.get("*/v1/members", () =>
        HttpResponse.json({
          items: joined
            ? [member(), member({ userId: "n", name: "Newcomer" })]
            : [member()],
        }),
      ),
      ...administrationAnswers(),
    );
    withTicket();
    openApp("/administration/members");
    const socket = await goOnline();
    const table = await screen.findByRole("table");
    await within(table).findByText("Dilan Ferat");
    joined = true;
    act(() => {
      socket.receive("MANAGED_LIST_CHANGED", { list: "MEMBERS" });
    });
    expect(await within(table).findByText("Newcomer")).toBeInTheDocument();
  });

  it("shows on the list of members who came", async () => {
    asUser();
    server.use(
      ...administrationAnswers(),
      http.get("*/v1/members", () => HttpResponse.json({ items: [member()] })),
    );
    withTicket();
    openApp("/administration/members");
    const socket = await goOnline();
    const table = await screen.findByRole("table");
    await within(table).findByText("Dilan Ferat");

    act(() => {
      socket.receive("PRESENCE_CHANGED", {
        presence: { userId: member().userId, online: true },
      });
    });
    await waitFor(() => {
      expect(within(table).getAllByText("Online")).not.toHaveLength(0);
    });
  });
});
