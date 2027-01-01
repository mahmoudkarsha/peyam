import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aChat,
  DILAN,
  direct,
  group,
  GROUP_ID,
  message,
  ME,
} from "../../support/chat";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";

afterEach(() => {
  vi.restoreAllMocks();
});

const BARAN = { userId: "u2", name: "Baran", handle: "wheat" };

describe("choosing people for a group", () => {
  it("shows the handles, and filters by name and handle", async () => {
    aChat({ conversations: [] });
    server.use(
      http.get("*/v1/me/contacts", () =>
        HttpResponse.json({
          items: [DILAN, BARAN].map((one) => ({ ...one, role: "MEMBER" })),
        }),
      ),
    );
    const { user } = openApp("/chats");
    await user.click(await screen.findByRole("button", { name: "New" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "New group" }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(await within(sheet).findByText("@wheat")).toBeInTheDocument();
    await user.click(within(sheet).getByRole("checkbox", { name: /Baran/ }));
    const search = within(sheet).getByRole("searchbox", {
      name: "Search people",
    });

    await user.type(search, "@dil{Enter}");
    expect(within(sheet).getByText("Dilan Azad")).toBeInTheDocument();
    expect(within(sheet).queryByText("Baran")).not.toBeInTheDocument();
    // Who is chosen stays chosen while hidden.
    expect(within(sheet).getByText("1 selected")).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "nobody");
    expect(within(sheet).getByText("Nobody found")).toBeInTheDocument();
  });
});

describe("the list of chats", () => {
  it("says who wrote an own last message, and that somebody is online beyond a hundred", async () => {
    const many = Array.from({ length: 150 }, (_, at) =>
      direct({
        id: `conversation-${String(at)}`,
        otherMember: {
          userId: `user-${String(at).padStart(3, "0")}`,
          name: `Person ${String(at)}`,
        },
        lastMessage: message(1, { sender: ME, text: `Mine ${String(at)}` }),
      }),
    );
    aChat({ conversations: many });
    const asked: number[] = [];
    server.use(
      http.get("*/v1/presences", ({ request }) => {
        const ids = new URL(request.url).searchParams.getAll("userId");
        asked.push(ids.length);
        return HttpResponse.json({
          items: ids.map((userId) => ({
            userId,
            online: userId === "user-149",
          })),
        });
      }),
    );
    openApp("/chats");

    await screen.findByText("Mine 0");
    expect(screen.getByText("Mine 0").closest("li")).toHaveTextContent(
      /You.*: Mine 0/,
    );
    expect(await screen.findByText("Online")).toBeInTheDocument();
    expect(asked.toSorted((a, b) => a - b)).toEqual([50, 100]);
  });
});

describe("the export of a chat", () => {
  it("names the conversation and its kind, and the file the day", async () => {
    aChat({
      conversations: [group({ lastNumber: 1, lastMessage: message(1) })],
    });
    let saved: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return "blob:x";
    });
    URL.revokeObjectURL = vi.fn();
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    const { user } = openApp(`/chats/${GROUP_ID}`);
    await user.click(
      await screen.findByRole("button", { name: "Conversation info" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Export chat" }),
    );
    await waitFor(() => {
      expect(names).toHaveLength(1);
    });
    expect(names[0]).toMatch(/^Harvest-\d{4}-\d{2}-\d{2}\.json$/);
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(reader.result as string);
      };
      reader.readAsText(saved as Blob);
    });
    expect(JSON.parse(text)).toMatchObject({
      conversation: { id: GROUP_ID, type: "GROUP", title: "Harvest" },
    });
  });
});
