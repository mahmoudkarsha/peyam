import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import {
  aChat,
  DILAN,
  direct,
  DIRECT_ID,
  group,
  GROUP_ID,
  ME,
} from "../../support/chat";
import { problem } from "../../support/answers";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";

const profile = { ...DILAN, role: "MEMBER", bio: "Grows wheat." };

describe("the list of chats", () => {
  it("shows previews and unread counts, and searches", async () => {
    aChat({ conversations: [direct(), group()] });
    const { user } = openApp("/chats");

    expect(await screen.findByText("Dilan Azad")).toBeInTheDocument();
    expect(screen.getByText("Text 1")).toBeInTheDocument();
    expect(screen.getByText("2 unread messages")).toBeInTheDocument();
    await expectAccessible();

    const search = screen.getByRole("searchbox", { name: "Search chats" });
    await user.type(search, "harv");
    expect(screen.queryByText("Dilan Azad")).not.toBeInTheDocument();
    await user.type(search, "zzz");
    expect(
      screen.getByText("No chat matches your search."),
    ).toBeInTheDocument();
  });

  it("starts a conversation by handle, and says when nobody has it", async () => {
    aChat({ conversations: [] });
    server.use(
      http.get("*/v1/member-profiles", ({ request }) =>
        HttpResponse.json({
          items:
            new URL(request.url).searchParams.get("handle") === "dilan"
              ? [profile]
              : [],
        }),
      ),
      http.post("*/v1/direct-conversations", () => HttpResponse.json(direct())),
      http.put("*/v1/direct-conversations/*", () =>
        HttpResponse.json(direct()),
      ),
      http.post("*/v1/conversations/direct", () => HttpResponse.json(direct())),
    );
    const { user, address } = openApp("/chats");

    await user.click(await screen.findByRole("button", { name: "New" }));
    await user.click(await screen.findByRole("menuitem", { name: "New chat" }));
    const dialog = await screen.findByRole("dialog");
    const field = within(dialog).getByRole("textbox", { name: "Handle" });
    await user.type(field, "nobody{Enter}");
    expect(
      await within(dialog).findByText(
        "Nobody in your organization has this handle.",
      ),
    ).toBeInTheDocument();
    await user.clear(field);
    await user.type(field, "@dilan{Enter}");

    await waitFor(() => {
      expect(address()).toBe(`/chats/${DIRECT_ID}`);
    });
  });

  it("shows the members of a group, and lets the person leave", async () => {
    let hasLeft = false;
    aChat({ conversations: [group()], messages: [] });
    server.use(
      http.get("*/v1/conversations/:id/members", () =>
        HttpResponse.json({
          items: [
            { ...ME, role: "ADMIN", joinedAt: "2026-12-01T08:00:00Z" },
            { ...DILAN, role: "MEMBER", joinedAt: "2026-12-01T08:00:00Z" },
          ],
        }),
      ),
      http.delete("*/v1/conversations/:id/members/:userId", () => {
        hasLeft = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, address } = openApp(`/chats/${GROUP_ID}`);

    await user.click(
      await screen.findByRole("button", { name: "Conversation info" }),
    );
    expect(
      await screen.findByRole("button", { name: /^Actions for .*Dilan Azad/ }),
    ).toBeInTheDocument();
    await expectAccessible();
    await user.click(screen.getByRole("button", { name: "Leave group" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(
      within(confirm).getByRole("button", { name: "Leave group" }),
    );

    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
    expect(hasLeft).toBe(true);
  });

  it("asks who is signed in again when the server refuses", async () => {
    aChat();
    let asked = 0;
    server.use(
      http.get("*/v1/conversations", () => {
        server.use(
          http.get("*/v1/me", () => {
            asked += 1;
            return problem(401, "UNAUTHENTICATED");
          }),
        );
        return problem(401, "UNAUTHENTICATED");
      }),
    );
    const { address } = openApp("/chats");

    await waitFor(() => {
      expect(address()).toContain("/sign-in");
    });
    expect(asked).toBeGreaterThan(0);
  });
});
