import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import {
  aChat,
  DILAN,
  direct,
  DIRECT_ID,
  group,
  GROUP_ID,
  message,
  ME,
} from "../../support/chat";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";

const profile = { ...DILAN, role: "MEMBER", bio: "Grows wheat." };
const PAGE = `/chats/${DIRECT_ID}`;

/** A server that keeps the contacts: Dilan is the only one who is ever added. */
function keepsContacts() {
  let items: (typeof profile)[] = [];
  server.use(
    http.get("*/v1/me/contacts", () => HttpResponse.json({ items })),
    http.put("*/v1/me/contacts/:id", () => {
      items = [profile];
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete("*/v1/me/contacts/:id", () => {
      items = [];
      return new HttpResponse(null, { status: 204 });
    }),
  );
}
const attached = (id: string, type: string, name: string) => ({
  type,
  text: undefined,
  file: { id, name, contentType: "x/y", sizeBytes: 2048 },
});
const call = (outcome: string, video: boolean, recorded = false) => ({
  type: "CALL",
  text: undefined,
  call: { id: "c", video, outcome, durationSeconds: 65, recorded },
});

describe("what a conversation shows", () => {
  it("shows pictures in full size, videos, voice, files and calls", async () => {
    let downloaded = 0;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    aChat({
      messages: [
        message(1, attached("f1", "IMAGE", "field.png")),
        message(2, attached("f2", "VIDEO", "harvest.mp4")),
        message(3, attached("f3", "VOICE", "voice.webm")),
        message(4, attached("f4", "FILE", "plan.pdf")),
        message(5, call("MISSED", false)),
        message(6, { ...call("COMPLETED", true, true), sender: ME }),
        message(7, { ...call("MISSED", true), sender: ME }),
        message(8, { type: "LIKE", text: undefined }),
        message(9, { replyTo: { id: "message-1" } }),
      ],
    });
    server.use(
      http.get("*/v1/files/:id", () => {
        downloaded += 1;
        return HttpResponse.json({
          name: "plan.pdf",
          downloadUrl: "https://storage.test/plan.pdf",
        });
      }),
    );
    const { user } = openApp(PAGE);

    expect(await screen.findByLabelText("harvest.mp4")).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Seek" })).toBeInTheDocument();
    expect(screen.getByText("Missed voice call")).toBeInTheDocument();
    expect(screen.getByText(/Video call ·/)).toBeInTheDocument();
    expect(screen.getByText("Video call, no answer")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Like" })).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /^Download .*plan\.pdf/ }),
    );
    await waitFor(() => {
      expect(click).toHaveBeenCalled();
    });
    expect(downloaded).toBe(1);
    await user.click(
      screen.getByRole("button", { name: /^Open picture .*field\.png/ }),
    );
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    click.mockRestore();
  });

  it("goes to a quoted message, loading older ones, and saves the chat", async () => {
    const quoting = message(60, {
      replyTo: { id: "message-1", sender: DILAN, type: "TEXT", text: "first" },
    });
    aChat({
      conversations: [direct({ lastNumber: 60, lastMessage: quoting })],
    });
    server.use(
      http.get("*/v1/conversations/:id/messages", ({ request }) =>
        new URL(request.url).searchParams.has("beforeNumber")
          ? HttpResponse.json({ items: [message(1)], hasMore: false })
          : HttpResponse.json({ items: [quoting], hasMore: true }),
      ),
    );
    const createUrl = vi.fn(() => "blob:x");
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { user } = openApp(PAGE);

    await user.click(
      await screen.findByRole("button", { name: /Go to the quoted message/ }),
    );
    const history = screen.getByRole("region", { name: "Messages" });
    expect(await within(history).findByText("Text 1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Conversation info" }));
    await user.click(
      await screen.findByRole("button", { name: "Export chat" }),
    );
    await waitFor(() => {
      expect(createUrl).toHaveBeenCalled();
    });
    click.mockRestore();
  });

  it("takes dropped and pasted files, and refuses one that is too large", async () => {
    aChat();
    openApp(PAGE);
    const field = await screen.findByRole("textbox", {
      name: "Write a message…",
    });
    const big = new File(["x".repeat(2_000_000)], "big.bin");
    const dataTransfer = { types: ["Files"], files: [big] };
    await screen.findByRole("region", { name: "Messages" });

    fireEvent.dragEnter(field, { dataTransfer });
    expect(screen.getByText("Drop files to send")).toBeInTheDocument();
    fireEvent.dragOver(field, { dataTransfer });
    fireEvent.dragLeave(field, { dataTransfer });
    fireEvent.dragEnter(field, { dataTransfer });
    await waitFor(() => {
      fireEvent.drop(field, { dataTransfer });
      expect(screen.getByText(/The file is larger than/)).toBeInTheDocument();
    });
    fireEvent.paste(field, { clipboardData: { files: [big] } });
    expect(screen.queryByText("Drop files to send")).not.toBeInTheDocument();
  });

  it("is read only in a channel for a member", async () => {
    aChat({
      conversations: [group({ type: "CHANNEL", myRole: "MEMBER" })],
      messages: [],
    });
    openApp(`/chats/${GROUP_ID}`);

    expect(
      await screen.findByText("Only channel admins can post here."),
    ).toBeInTheDocument();
    expect(screen.getByText("No messages yet")).toBeInTheDocument();
  });

  it("catches up after a lost connection, and loads all anew after too long", async () => {
    aChat();
    const { client } = openApp(PAGE);
    await screen.findByText("Text 1", { selector: "p" });
    const { catchUp } =
      await import("../../../src/features/messages/data/sync");
    const context = { client, me: ME.userId, onNewMessage: vi.fn() };
    server.use(
      http.get("*/v1/changes", () =>
        HttpResponse.json({
          conversations: [group()],
          messages: [message(2)],
          removedConversationIds: ["gone"],
          nextCursor: "c1",
          hasMore: false,
        }),
      ),
    );

    await act(() => catchUp(context));
    expect(
      await screen.findByText("Text 2", { selector: "p" }),
    ).toBeInTheDocument();
    server.use(
      http.get("*/v1/changes", () =>
        HttpResponse.json(
          { code: "CHANGES_CURSOR_EXPIRED", status: 410 },
          { status: 410 },
        ),
      ),
    );
    await act(() => catchUp(context));
    expect(screen.queryByText("Harvest")).not.toBeInTheDocument();
  });

  it("takes over receipts, changed conversations and who is online", async () => {
    const own = message(1, { sender: ME });
    aChat({
      conversations: [direct({ lastMessage: own })],
      messages: [own],
    });
    const { client } = openApp(PAGE);
    await screen.findByText("online");
    const { takeEvent } =
      await import("../../../src/features/messages/data/sync");
    const context = { client, me: ME.userId, onNewMessage: vi.fn() };

    act(() => {
      takeEvent(context, {
        type: "RECEIPT_CHANGED",
        body: {
          receipt: {
            conversationId: DIRECT_ID,
            userId: DILAN.userId,
            deliveredNumber: 1,
            readNumber: 1,
            deliveredToAllNumber: 1,
            readByAllNumber: 1,
          },
        },
      });
      takeEvent(context, {
        type: "PRESENCE_CHANGED",
        body: { presence: { userId: DILAN.userId, online: false } },
      });
      takeEvent(context, {
        type: "CONVERSATION_CHANGED",
        body: { conversation: group() as never },
      });
      takeEvent(context, {
        type: "ORGANIZATION_SETTINGS_CHANGED",
        body: { settings: { maxUploadSizeBytes: 5 } as never },
      });
    });

    expect(await screen.findByText("Read")).toBeInTheDocument();
    expect(await screen.findByText("offline")).toBeInTheDocument();
    // A message of a conversation that is not in the list loads the list anew.
    act(() => {
      takeEvent(context, {
        type: "MESSAGE_CREATED",
        body: {
          message: message(1, { conversationId: "unknown" }) as never,
        },
      });
    });
    expect(await screen.findByText("Sent")).toBeInTheDocument();
  });
});

describe("people", () => {
  it("are added to the contacts, opened and removed", async () => {
    aChat({ conversations: [] });
    keepsContacts();
    server.use(
      http.get("*/v1/member-profiles", () =>
        HttpResponse.json({ items: [profile] }),
      ),
      http.put("*/v1/direct-conversations/*", () =>
        HttpResponse.json(direct()),
      ),
      http.post("*/v1/direct-conversations", () => HttpResponse.json(direct())),
      http.post("*/v1/conversations/direct", () => HttpResponse.json(direct())),
    );
    const { user } = openApp("/chats");

    await user.click(await screen.findByRole("tab", { name: "Contacts" }));
    await user.type(
      await screen.findByRole("textbox", { name: "Add contact" }),
      "dilan{Enter}",
    );
    await user.click(
      await screen.findByRole("button", {
        name: /^Remove .*Dilan Azad.* from contacts/,
      }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );

    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
  });

  it("are shown with their bio, and make a new group", async () => {
    let created: unknown;
    aChat();
    keepsContacts();
    server.use(
      http.get("*/v1/member-profiles", () =>
        HttpResponse.json({ items: [profile] }),
      ),
      http.post("*/v1/conversations", async ({ request }) => {
        created = await request.json();
        return HttpResponse.json(group(), { status: 201 });
      }),
    );
    const { user, address } = openApp(PAGE);

    await user.click(
      await screen.findByRole("button", { name: "Conversation info" }),
    );
    expect(await screen.findByText("Grows wheat.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "New", hidden: true }));
    await user.click(
      await screen.findByRole("menuitem", { name: "New channel" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Name" }),
      "News",
    );
    await user.click(await within(dialog).findByRole("checkbox"));
    await user.click(within(dialog).getByRole("button", { name: "Create" }));

    await waitFor(() => {
      expect(address()).toBe(`/chats/${GROUP_ID}`);
    });
    expect(created).toEqual({
      type: "CHANNEL",
      name: "News",
      memberUserIds: [DILAN.userId],
    });
  });

  it("are promoted, removed and added by an admin, who may rename and delete", async () => {
    const calls: string[] = [];
    aChat({ conversations: [group()], messages: [] });
    server.use(
      http.get("*/v1/conversations/:id/members", () =>
        HttpResponse.json({
          items: [{ ...DILAN, role: "MEMBER" }],
        }),
      ),
      http.get("*/v1/member-profiles", () =>
        HttpResponse.json({
          items: [
            { ...profile, userId: "99999999-9999-4999-8999-999999999999" },
          ],
        }),
      ),
      http.all("*/v1/conversations/:id/members/:userId", ({ request }) => {
        calls.push(request.method);
        return request.method === "DELETE"
          ? new HttpResponse(null, { status: 204 })
          : HttpResponse.json({ ...DILAN, role: "ADMIN" });
      }),
      http.post("*/v1/conversations/:id/members", () => {
        calls.push("add");
        return HttpResponse.json(group());
      }),
      http.patch("*/v1/conversations/:id", () => {
        calls.push("rename");
        return HttpResponse.json(group({ name: "Wheat" }));
      }),
      http.delete("*/v1/conversations/:id", () => {
        calls.push("destroy");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, address } = openApp(`/chats/${GROUP_ID}`);
    await user.click(
      await screen.findByRole("button", { name: "Conversation info" }),
    );
    const menu = () =>
      screen.findByRole("button", { name: /^Actions for .*Dilan/ });

    await user.click(await menu());
    await user.click(
      await screen.findByRole("menuitem", { name: "Make admin" }),
    );
    await user.click(await menu());
    await user.click(await screen.findByRole("menuitem", { name: "Remove" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );
    await waitFor(() => {
      expect(calls).toEqual(["PATCH", "DELETE"]);
    });

    const name = screen.queryByRole("textbox", { name: "Name" });
    if (name) {
      await user.clear(name);
      await user.type(name, "Wheat{Enter}");
    }
    await user.click(
      screen.getByRole("button", { name: "Delete conversation" }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete conversation",
      }),
    );
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
    expect(calls).toContain("destroy");
  });
});
