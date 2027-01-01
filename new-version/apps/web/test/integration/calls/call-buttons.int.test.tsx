import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { SETTINGS } from "../../support/administration";
import { aChat, group, GROUP_ID } from "../../support/chat";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";

function aRecordingChat(recordingEnabled: boolean) {
  aChat({ conversations: [group()], messages: [] });
  server.use(
    http.get("*/v1/organization-settings", () =>
      HttpResponse.json({ ...SETTINGS, recordingEnabled }),
    ),
  );
  return openApp(`/chats/${GROUP_ID}`);
}

describe("the buttons that start a call", () => {
  it.each([
    [true, "Voice call · This call is recorded"],
    [false, "Voice call"],
  ])("say in the tooltip whether it is recorded: %s", async (on, hint) => {
    const { user } = aRecordingChat(on);
    const [button] = await screen.findAllByRole("button", {
      name: "Voice call",
    });
    await user.hover(button as HTMLElement);
    expect(await screen.findByText(hint)).toBeInTheDocument();
  });
});
