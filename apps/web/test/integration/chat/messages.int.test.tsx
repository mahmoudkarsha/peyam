import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { uploadFile } from "../../../src/features/messages/data/upload";
import { localStore } from "../../../src/shared/live/local-store";
import {
  aChat,
  DILAN,
  direct,
  DIRECT_ID,
  message,
  ME,
} from "../../support/chat";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { sockets } from "../../support/socket";

vi.mock("socket.io-client", () => import("../../support/socket"));
vi.mock("../../../src/features/messages/data/upload", () => ({
  uploadFile: vi.fn(),
}));

const PAGE = `/chats/${DIRECT_ID}`;

const write = () => screen.findByRole("textbox", { name: "Write a message…" });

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

describe("a conversation", () => {
  it("never makes HTML of a text, and links only web and mail addresses", async () => {
    aChat({
      messages: [
        message(1, {
          text: '<img src=x onerror="alert(1)"> javascript:alert(1) https://example.test/a.',
        }),
      ],
    });
    openApp(PAGE);

    const history = await screen.findByRole("region", { name: "Messages" });
    const link = await within(history).findByRole("link", {
      name: "https://example.test/a",
    });
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(history).getAllByRole("link")).toHaveLength(1);
    expect(history.querySelector("img[src='x']")).toBeNull();
    expect(history).toHaveTextContent("javascript:alert(1)");
    await expectAccessible();
  });

  it("sends with Enter, once, and shows the tick", async () => {
    const { sent } = aChat();
    const { user } = openApp(PAGE);

    await user.type(await write(), "Silav{Enter}");

    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]).toMatchObject({ type: "TEXT", text: "Silav" });
    expect(sent[0]?.["clientMessageId"]).toEqual(expect.any(String));
    expect(await screen.findByText("Sent")).toBeInTheDocument();
  });

  it("keeps what is written without a connection, and sends it once, in order", async () => {
    const { sent } = aChat();
    let isOffline = true;
    server.use(
      http.post("*/v1/conversations/:id/messages", () =>
        isOffline ? HttpResponse.error() : undefined,
      ),
    );
    const { user } = openApp(PAGE);

    await user.type(await write(), "one{Enter}");
    await user.type(await write(), "two{Enter}");
    expect(await screen.findAllByText("Sending")).toHaveLength(2);
    expect(await localStore.list("outbox/")).toHaveLength(2);
    isOffline = false;
    act(() => void window.dispatchEvent(new Event("online")));

    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });
    expect(sent.map(({ text }) => text)).toEqual(["one", "two"]);
    await waitFor(async () => {
      expect(await localStore.list("outbox/")).toHaveLength(0);
    });
  });

  it("keeps a refused message, which can be thrown away", async () => {
    aChat();
    server.use(
      http.post("*/v1/conversations/:id/messages", () =>
        HttpResponse.json(
          { code: "CONVERSATION_READ_ONLY", status: 403 },
          { status: 403 },
        ),
      ),
    );
    const { user } = openApp(PAGE);

    await user.type(await write(), "no{Enter}");

    // The news of the calls are an alert too, and always there.
    const refusal = await screen.findByText("Only admins can write here.");
    expect(refusal).toHaveAttribute("role", "alert");
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => {
      expect(refusal).not.toBeInTheDocument();
    });
  });

  it("changes and deletes an own message, and answers another", async () => {
    const own = message(2, { sender: ME, text: "mine" });
    const { sent } = aChat({
      conversations: [direct({ lastNumber: 2, lastMessage: own })],
      messages: [message(1), own],
    });
    let isDeleted = false;
    server.use(
      http.patch("*/v1/messages/:id", () =>
        HttpResponse.json({
          ...own,
          text: "better",
          editedAt: "2026-12-01T09:00:00Z",
          changedAt: "2026-12-01T09:00:00Z",
        }),
      ),
      http.delete("*/v1/messages/:id", () => {
        isDeleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = openApp(PAGE);
    const history = await screen.findByRole("region", { name: "Messages" });
    const menu = (name: string) =>
      within(history).findByRole("button", {
        name: new RegExp(`^Actions for the message of .*${name}`),
      });

    await user.click(await menu(ME.name));
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
    await user.clear(await write());
    await user.type(await write(), "better{Enter}");
    expect(await within(history).findByText("better")).toBeInTheDocument();
    expect(within(history).getByText("edited")).toBeInTheDocument();

    await user.click(await menu(DILAN.name));
    await user.click(await screen.findByRole("menuitem", { name: "Reply" }));
    await user.type(await write(), "yes{Enter}");
    await waitFor(() => {
      expect(sent[0]).toMatchObject({ replyToMessageId: "message-1" });
    });

    await user.click(await menu(ME.name));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    expect(
      await within(history).findByText("This message was deleted"),
    ).toBeInTheDocument();
    expect(isDeleted).toBe(true);
  });

  it("waits for the virus check of a file, and refuses a file that is too large", async () => {
    const { sent } = aChat();
    withTicket();
    const file = {
      id: "file-1",
      name: "plan.pdf",
      contentType: "application/pdf",
      sizeBytes: 3,
      purpose: "MESSAGE",
      status: "PENDING",
      createdAt: "2026-12-01T08:00:00Z",
    };
    // jsdom's files can't be sent; the upload itself is tested on its own.
    vi.mocked(uploadFile).mockResolvedValue(file as never);
    server.use(http.get("*/v1/files/:id", () => HttpResponse.json(file)));
    const { user } = openApp(PAGE);
    const socket = await goOnline();
    socket.answer = () => ({
      ok: true,
      message: message(2, { sender: ME, type: "FILE" }),
    });
    await write();

    await user.upload(
      screen.getByTestId("attach"),
      new File(["x".repeat(2_000_000)], "big.bin"),
    );
    await user.upload(
      screen.getByTestId("attach"),
      new File(["abc"], "plan.pdf", { type: "application/pdf" }),
    );
    expect(
      await screen.findByText("Checking for viruses…"),
    ).toBeInTheDocument();
    expect(socket.emitted.map(([type]) => type)).not.toContain("MESSAGE_SEND");
    act(() => {
      socket.receive("FILE_CHECKED", { file: { ...file, status: "READY" } });
    });

    await waitFor(() => {
      expect(socket.emitted.map(([type]) => type)).toContain("MESSAGE_SEND");
    });
    expect(sent).toHaveLength(0);
    expect(screen.queryByText("big.bin")).not.toBeInTheDocument();
  });

  it("takes over what the live connection brings", async () => {
    aChat();
    withTicket();
    openApp(PAGE);
    const socket = await goOnline();
    const history = await screen.findByRole("region", { name: "Messages" });
    await within(history).findByText("Text 1");

    act(() => {
      socket.receive("TYPING_CHANGED", {
        conversationId: DIRECT_ID,
        person: DILAN,
        typing: true,
      });
    });
    expect((await screen.findAllByText("typing…")).length).toBeGreaterThan(0);
    act(() => {
      socket.receive("MESSAGE_CREATED", { message: message(2) });
    });
    expect(await within(history).findByText("Text 2")).toBeInTheDocument();
    act(() => {
      socket.receive("POKED", { person: DILAN });
    });
    expect(
      await screen.findByText(/Dilan Azad.* poked you/),
    ).toBeInTheDocument();
    act(() => {
      socket.receive("CONVERSATION_REMOVED", {
        conversationId: DIRECT_ID,
      });
    });

    expect(
      await screen.findByText("This conversation is not there"),
    ).toBeInTheDocument();
  });

  it("forgets everything of the chat when the server signs the person out", async () => {
    aChat();
    withTicket();
    openApp(PAGE);
    const socket = await goOnline();
    await screen.findByText("Text 1", { selector: "p" });
    expect(await localStore.get("conversations")).toBeDefined();

    server.use(
      http.get("*/v1/me", () =>
        HttpResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 }),
      ),
    );
    act(() => {
      socket.receive("ENDED", { reason: "SIGNED_OUT_BY_ADMIN" });
      socket.drop();
    });

    expect(
      await screen.findByText("An administrator signed you out."),
    ).toBeInTheDocument();
    await waitFor(async () => {
      expect(await localStore.get("conversations")).toBeUndefined();
    });
  });
});
