import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { SETTINGS } from "../../support/administration";
import { aChat, direct, DIRECT_ID, group, GROUP_ID } from "../../support/chat";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";

/** The part of the page that holds the list, which the search field stands in. */
const list = () =>
  screen
    .getByRole("searchbox", { name: "Search chats", hidden: true })
    .closest("section");

describe("the chat on a phone", () => {
  // jsdom loads no styles: the class is what hides the list below the width of a tablet.
  it("hides the list while a conversation is open, which has a way back", async () => {
    aChat();
    openApp(`/chats/${DIRECT_ID}`);
    expect(
      await screen.findByRole("link", { name: "Back to the chats" }),
    ).toHaveAttribute("href", "/chats");
    expect(list()).toHaveClass("max-md:hidden");
  });

  it("shows the list while none is open", async () => {
    aChat();
    openApp("/chats");
    await screen.findByRole("heading", { level: 1, name: "Chats" });
    expect(list()).not.toHaveClass("max-md:hidden");
  });

  /** As `aChat`, in an organization that allows calls. */
  function aCallingChat(conversations: object[]) {
    aChat({ conversations, messages: [] });
    server.use(
      http.get("*/v1/organization-settings", () => HttpResponse.json(SETTINGS)),
    );
  }

  it("has no call buttons in the head of a channel, unlike a group", async () => {
    aCallingChat([group({ type: "CHANNEL" }), direct()]);
    openApp(`/chats/${GROUP_ID}`);
    await screen.findByRole("heading", { level: 1, name: "Harvest" });
    expect(
      screen.queryByRole("button", { name: /^(Voice call|Video call|Call)$/ }),
    ).not.toBeInTheDocument();
  });

  it("has them in the head of a group", async () => {
    aCallingChat([group()]);
    openApp(`/chats/${GROUP_ID}`);
    expect(
      await screen.findAllByRole("button", { name: "Voice call" }),
    ).not.toHaveLength(0);
  });
});
