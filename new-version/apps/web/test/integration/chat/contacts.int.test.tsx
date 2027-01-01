import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { localStore } from "../../../src/shared/live/local-store";
import { problem } from "../../support/answers";
import { aChat, DILAN, direct, group } from "../../support/chat";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

describe("the contacts", () => {
  it("come from the server, and are added and removed there", async () => {
    aChat({ conversations: [] });
    const asked: string[] = [];
    server.use(
      http.get("*/v1/me/contacts", ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json({ items: [{ ...DILAN, role: "MEMBER" }] })
          : HttpResponse.json({ items: [], nextCursor: "n" }),
      ),
      http.get("*/v1/member-profiles", () =>
        HttpResponse.json({
          items: [{ userId: "u2", name: "Baran", handle: "baran" }],
        }),
      ),
      http.put("*/v1/me/contacts/:id", ({ params }) => {
        asked.push(`put ${String(params["id"])}`);
        return new HttpResponse(null, { status: 204 });
      }),
      http.delete("*/v1/me/contacts/:id", ({ params }) => {
        asked.push(`delete ${String(params["id"])}`);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = openApp("/chats");

    await user.click(await screen.findByRole("tab", { name: "Contacts" }));
    expect(await screen.findByText("Dilan Azad")).toBeInTheDocument();
    await user.type(
      screen.getByRole("textbox", { name: "Add contact" }),
      "baran{Enter}",
    );
    expect(await screen.findByText("Baran")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /^Remove .*Dilan Azad/ }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Remove",
      }),
    );
    await waitFor(() => {
      expect(screen.queryByText("Dilan Azad")).not.toBeInTheDocument();
    });
    expect(asked).toEqual(["put u2", `delete ${DILAN.userId}`]);
  });

  it("say when they are full, and are read without a connection", async () => {
    aChat({ conversations: [] });
    server.use(
      http.get("*/v1/member-profiles", () =>
        HttpResponse.json({ items: [DILAN] }),
      ),
      http.put("*/v1/me/contacts/:id", () => problem(409, "CONTACTS_FULL")),
    );
    const { user } = openApp("/chats");
    await user.click(await screen.findByRole("tab", { name: "Contacts" }));
    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
    await user.type(
      screen.getByRole("textbox", { name: "Add contact" }),
      "dilan{Enter}",
    );
    expect(
      await screen.findByText(/Your contacts are full/),
    ).toBeInTheDocument();
    await expect(localStore.get("contacts")).resolves.toEqual([]);
  });
});

describe("the list of chats", () => {
  it("offers groups and channels only to who may make them", async () => {
    asUser({ role: "MEMBER" });
    const { user } = openApp("/chats");
    await user.click(await screen.findByRole("button", { name: "New" }));
    expect(
      await screen.findByRole("menuitem", { name: "New chat" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "New group" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "New channel" })).toBeNull();
  });

  it("numbers the unread conversations in the menu and in the tab", async () => {
    aChat({ conversations: [direct(), group()] });
    openApp("/chats");
    await waitFor(() => {
      expect(document.title).toBe("(1) Chats");
    });
    expect(
      screen.getByRole("link", {
        name: /Chats\s*, 1 conversation with unread messages/,
      }),
    ).toBeInTheDocument();
  });

  it("keeps a name and a text together in one line", async () => {
    aChat({
      conversations: [
        group({
          lastMessage: {
            id: "m",
            clientMessageId: "c",
            conversationId: "x",
            number: 1,
            sender: DILAN,
            type: "TEXT",
            text: "Silav 2",
            createdAt: "2026-12-01T08:00:00Z",
            changedAt: "2026-12-01T08:00:00Z",
          },
        }),
      ],
    });
    openApp("/chats");
    const text = await screen.findByText("Silav 2", { selector: "bdi" });
    expect(text.parentElement).toHaveAttribute("dir", "auto");
    expect(text.parentElement).toHaveTextContent("Dilan Azad: Silav 2");
  });
});
