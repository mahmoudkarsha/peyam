import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, SAHEL } from "../../support/world";

describe("the organization of a member", () => {
  it("is left only after a question, and says why the only owner can't", async () => {
    asUser();
    server.use(
      http.post("*/v1/organizations/:id/leave", () =>
        problem(409, "ORGANIZATION_LAST_OWNER"),
      ),
    );
    const { user } = openApp("/organization");
    await user.click(await screen.findByRole("button", { name: "Leave" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: new RegExp(`^Leave .*${SAHEL.name}`),
    });
    await user.click(within(dialog).getByRole("button", { name: "Leave" }));
    expect(
      await screen.findByText(/An organization needs an owner/),
    ).toBeInTheDocument();
  });

  it("leads away after leaving", async () => {
    asUser({ role: "MEMBER" });
    server.use(
      http.post("*/v1/organizations/:id/leave", () => {
        asUser({ organizations: [] });
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, address } = openApp("/organization");
    await user.click(await screen.findByRole("button", { name: "Leave" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Leave" }));
    await waitFor(() => {
      expect(address()).toBe("/no-organization");
    });
  });

  it("is told that calls are recorded, until they confirm it", async () => {
    asUser({ role: "MEMBER" });
    const changedAt = "2026-12-01T08:00:00Z";
    let confirmed: unknown;
    server.use(
      http.get("*/v1/recording-notice", () =>
        HttpResponse.json({
          status: "PENDING",
          recordingEnabled: true,
          changedAt,
        }),
      ),
      http.post("*/v1/recording-notice/confirm", async ({ request }) => {
        confirmed = await request.json();
        return HttpResponse.json({
          status: "CONFIRMED",
          recordingEnabled: true,
          changedAt,
        });
      }),
    );
    const { user } = openApp("/calls");
    const notice = await screen.findByRole("alertdialog", {
      name: "Calls are now recorded",
    });
    await user.keyboard("{Escape}");
    expect(notice).toBeInTheDocument();
    await user.click(
      within(notice).getByRole("button", { name: "I understand" }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
    expect(confirmed).toEqual({ changedAt });
  });
});
