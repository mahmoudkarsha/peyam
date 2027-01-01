import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { administrationAnswers, member } from "../../support/administration";
import { problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

const ADDRESS = "/administration/members";

function row(name: string) {
  return screen.getByRole("row", { name: new RegExp(name) });
}

describe("the members of an organization", () => {
  beforeEach(() => {
    server.use(...administrationAnswers());
  });

  it("offers an admin nothing on an owner, and no owner role to give", async () => {
    asUser({ role: "ADMIN" });
    server.use(
      http.get("*/v1/members", () =>
        HttpResponse.json({
          items: [
            member(),
            member({ userId: "o", name: "Zin", role: "OWNER" }),
          ],
        }),
      ),
    );
    const { user } = openApp(ADDRESS);
    await screen.findByText("Dilan Ferat");
    expect(within(row("Zin")).queryByRole("button")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /^Actions for .*Dilan Ferat/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Change" }));
    await user.click(await screen.findByRole("combobox", { name: "Role" }));
    expect(
      await screen.findByRole("option", { name: "Admin" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Owner" }),
    ).not.toBeInTheDocument();
  });

  it("asks before it removes somebody, and says why it was refused", async () => {
    asUser();
    let removed = 0;
    server.use(
      http.delete("*/v1/members/:id", () => {
        removed += 1;
        return problem(409, "ORGANIZATION_LAST_OWNER");
      }),
    );
    const { user } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("button", { name: /^Actions for .*Dilan Ferat/ }),
    );
    await user.click(
      await screen.findByRole("menuitem", {
        name: "Remove from organization",
      }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: /^Remove .*Dilan Ferat/,
    });
    expect(removed).toBe(0);
    await user.click(
      within(dialog).getByRole("button", { name: "Remove from organization" }),
    );
    expect(
      await screen.findByText(/An organization needs an owner/),
    ).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();
  });

  it("shows the password of a new member once, and keeps it nowhere", async () => {
    asUser();
    let sent: { temporaryPassword: string } | undefined;
    server.use(
      http.post("*/v1/members", async ({ request }) => {
        sent = (await request.json()) as { temporaryPassword: string };
        return HttpResponse.json(member(), { status: 201 });
      }),
    );
    const { user, address, client } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("button", { name: "Add with a password" }),
    );
    await user.type(await screen.findByLabelText("Display name"), "New Person");
    await user.type(screen.getByLabelText("Email"), "new@example.test");
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Add with a password",
      }),
    );
    const shown = await screen.findByRole("alertdialog", {
      name: "Note the temporary password now",
    });
    const password = sent?.temporaryPassword ?? "none";
    expect(within(shown).getByText(password)).toBeInTheDocument();
    expect(address()).toBe(ADDRESS);
    expect(JSON.stringify(localStorage)).not.toContain(password);
    await user.click(within(shown).getByRole("button", { name: "I noted it" }));
    await waitFor(() => {
      expect(screen.queryByText(password)).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(
        JSON.stringify(
          client
            .getMutationCache()
            .getAll()
            .map(({ state }) => state),
        ),
      ).not.toContain(password);
    });
  });

  it("invites somebody, and shows at the address why it was refused", async () => {
    asUser();
    server.use(
      http.post("*/v1/organization-invitations", () =>
        problem(409, "ACCOUNT_IN_OTHER_CUSTOMER"),
      ),
    );
    const { user } = openApp(ADDRESS);
    await user.click(await screen.findByRole("button", { name: "Invite" }));
    await user.type(await screen.findByLabelText("Email"), "a@example.test");
    await user.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(
      await screen.findByText(/organization of another customer/),
    ).toBeInTheDocument();
  });

  it("asks before it signs everybody out", async () => {
    asUser();
    let ended = false;
    server.use(
      http.delete("*/v1/member-sessions", () => {
        ended = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("button", { name: "Sign everybody out" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(ended).toBe(false);
    await user.click(
      within(dialog).getByRole("button", { name: "Sign everybody out" }),
    );
    expect(
      await screen.findByText("Everybody else is signed out"),
    ).toBeInTheDocument();
  });

  it("sends an invitation again, and revokes one after asking", async () => {
    asUser();
    const done: string[] = [];
    server.use(
      http.post("*/v1/organization-invitations/:id/renew", () => {
        done.push("renew");
        return HttpResponse.json({});
      }),
      http.post("*/v1/organization-invitations/:id/revoke", () => {
        done.push("revoke");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = openApp("/administration/invitations");
    await user.click(
      await screen.findByRole("button", {
        name: /^Send again.*nu@example\.test/,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: /^Revoke.*nu@example\.test/ }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Revoke" }));
    await screen.findByText("Invitation revoked");
    expect(done).toEqual(["renew", "revoke"]);
  });
});
