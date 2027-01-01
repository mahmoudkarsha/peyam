import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { administrationAnswers, SETTINGS } from "../../support/administration";
import { problem } from "../../support/answers";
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
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { SUBSCRIPTION } from "../../support/plan";
import { server } from "../../support/server";
import { asUser, NEWROZ, SAHEL } from "../../support/world";

beforeEach(() => {
  server.use(...administrationAnswers());
});

function planIs(change: object) {
  server.use(
    http.get("*/v1/subscription", () =>
      HttpResponse.json({ ...SUBSCRIPTION, ...change }),
    ),
  );
}

function readOnly(change: object = {}) {
  server.use(
    http.get("*/v1/organization-settings", () =>
      HttpResponse.json({ ...SETTINGS, ...change, isReadOnly: true }),
    ),
  );
}

describe("the page of the plan", () => {
  it("shows the plan, what is used of it, other plans and how to reach us", async () => {
    asUser();
    openApp("/administration/plan");
    expect(
      await screen.findByRole("heading", { name: "Team" }),
    ).toBeInTheDocument();
    expect(screen.getByText("3 of 10")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Company" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "hello@example.test" }),
    ).toHaveAttribute("href", "mailto:hello@example.test");
    expect(screen.getByRole("link", { name: "+43 1 234567" })).toHaveAttribute(
      "href",
      "tel:+431234567",
    );
    await expectAccessible();
  });
});

describe("the notices", () => {
  it("warn an owner of storage that is nearly full, and of the days after the paid time", async () => {
    asUser();
    planIs({
      access: "REMINDER",
      usage: { ...SUBSCRIPTION.usage, storageLevel: "NEARLY_FULL" },
    });
    openApp("/administration/members");
    expect(await screen.findByText(/more than 80 % full/)).toBeInTheDocument();
    expect(screen.getByText(/The paid time ended on/)).toBeInTheDocument();
  });

  it("don't tell an admin about the storage", async () => {
    asUser({ role: "ADMIN" });
    planIs({
      access: "REMINDER",
      usage: { ...SUBSCRIPTION.usage, storageLevel: "FULL" },
    });
    openApp("/administration/members");
    expect(
      await screen.findByText(/The paid time ended on/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/storage is full/)).not.toBeInTheDocument();
  });

  it("tell everybody that the organization is read-only, and offer nothing new", async () => {
    asUser({ role: "MEMBER" });
    readOnly();
    openApp("/chats");
    expect(await screen.findByText(/The plan has ended/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^New/ }),
    ).not.toBeInTheDocument();
  });
});

describe("a read-only organization", () => {
  it("invites and adds nobody", async () => {
    asUser();
    readOnly();
    openApp("/administration/members");
    expect(
      await screen.findByText(/Not possible: the plan has ended/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Invite" }),
    ).not.toBeInTheDocument();
  });

  it("changes no setting, and still switches recording off", async () => {
    asUser();
    readOnly({ recordingEnabled: true });
    let sent: unknown;
    server.use(
      http.patch("*/v1/organization-settings", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(SETTINGS);
      }),
    );
    const { user } = openApp("/administration/settings");
    await user.click(
      await screen.findByRole("button", { name: "Switch recording off" }),
    );
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Switch recording off",
      }),
    );
    await waitFor(() => {
      expect(sent).toEqual({ recordingEnabled: false });
    });
  });
});

describe("the chats of a read-only organization", () => {
  it("offer no reply, edit or call, and still delete", async () => {
    aChat({
      messages: [message(1, { sender: ME }), message(2)],
      conversations: [direct({ lastNumber: 2 })],
    });
    readOnly({ callsEnabled: true });
    const { user } = openApp(`/chats/${DIRECT_ID}`);
    expect(
      await screen.findByText(/Not possible: the plan has ended/),
    ).toBeInTheDocument();
    await user.click(
      await screen.findByRole("button", { name: /^Actions for .*Rojda/ }),
    );
    expect(
      await screen.findByRole("menuitem", { name: "Delete" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: /Reply|Edit/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /call/i }),
    ).not.toBeInTheDocument();
  });

  it("change nothing of a group, and still remove from it and leave it", async () => {
    aChat({ conversations: [group()] });
    readOnly();
    server.use(
      http.get("*/v1/conversations/:id/members", () =>
        HttpResponse.json({
          items: [
            { ...ME, role: "ADMIN" },
            { ...DILAN, role: "MEMBER" },
          ],
        }),
      ),
    );
    const { user } = openApp(`/chats/${GROUP_ID}`);
    await user.click(
      await screen.findByRole("button", { name: "Conversation info" }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).queryByRole("button", {
        name: /Add members|Change picture/,
      }),
    ).not.toBeInTheDocument();
    expect(within(sheet).queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      within(sheet).getByRole("button", { name: /Leave group/ }),
    ).toBeEnabled();
    await user.click(
      await within(sheet).findByRole("button", { name: /Dilan/ }),
    );
    expect(
      await screen.findByRole("menuitem", { name: /Remove/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
  });

  it("add no contact, and open only conversations that exist", async () => {
    aChat();
    readOnly();
    server.use(
      http.get("*/v1/me/contacts", () =>
        HttpResponse.json({
          items: [
            { ...DILAN, role: "MEMBER" },
            { userId: "u2", name: "Baran", role: "MEMBER" },
          ],
        }),
      ),
    );
    const { user, address } = openApp("/chats");
    await user.click(await screen.findByRole("tab", { name: "Contacts" }));
    expect(
      await screen.findByRole("button", { name: /^Baran/ }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("textbox", { name: "Add contact" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Remove .*Baran/ }),
    ).toBeEnabled();
    await user.click(screen.getByRole("button", { name: /@dilan/ }));
    await waitFor(() => {
      expect(address()).toBe(`/chats/${DIRECT_ID}`);
    });
  });
});

describe("the second step of everybody", () => {
  it("is asked for only by an owner who has one", async () => {
    asUser();
    openApp("/administration/settings");
    expect(
      await screen.findByRole("switch", {
        name: "Everybody needs a second step",
      }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(
      screen.getByRole("link", { name: "To your account" }),
    ).toHaveAttribute("href", "/account");
  });

  it("is switched on after asking", async () => {
    asUser({ twoFactorEnabled: true });
    let sent: unknown;
    server.use(
      http.patch("*/v1/organization-settings", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(SETTINGS);
      }),
    );
    const { user } = openApp("/administration/settings");
    await user.click(
      await screen.findByRole("switch", {
        name: "Everybody needs a second step",
      }),
    );
    const asked = await screen.findByRole("alertdialog");
    expect(sent).toBeUndefined();
    await user.click(within(asked).getByRole("button", { name: "Confirm" }));
    await waitFor(() => {
      expect(sent).toEqual({ secondStepRequired: true });
    });
  });
});

describe("a login without the second step that is asked for", () => {
  const refused = () => {
    server.use(
      http.get("*/v1/members", () => problem(403, "SECOND_STEP_REQUIRED")),
    );
  };

  it("is led to the page that sets one up, and can sign out there", async () => {
    asUser({ organizations: [SAHEL, NEWROZ] });
    refused();
    const { address } = openApp("/administration/members");
    expect(
      await screen.findByRole("heading", { name: "Set up a second step" }),
    ).toBeInTheDocument();
    expect(address()).toBe("/second-step?redirect=%2Fadministration%2Fmembers");
    expect(screen.getByRole("button", { name: "Set it up now" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /^Work in .Newroz.$/ }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });

  it("asks who has one already to sign in again with it", async () => {
    asUser({ twoFactorEnabled: true });
    refused();
    openApp("/administration/members");
    expect(
      await screen.findByRole("button", { name: "Sign in again" }),
    ).toBeEnabled();
  });
});
