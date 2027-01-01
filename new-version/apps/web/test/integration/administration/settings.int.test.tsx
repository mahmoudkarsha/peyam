import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { administrationAnswers, SETTINGS } from "../../support/administration";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

const ADDRESS = "/administration/settings";

describe("the settings of an organization", () => {
  beforeEach(() => {
    server.use(...administrationAnswers());
  });

  it("lets an admin only read them, without an export", async () => {
    asUser({ role: "ADMIN" });
    openApp(ADDRESS);
    expect(
      await screen.findByText("Only owners can change these settings."),
    ).toBeInTheDocument();
    expect(await screen.findByText("Calls")).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Export organization data" }),
    ).not.toBeInTheDocument();
  });

  it("warns before recording is switched on", async () => {
    asUser();
    const sent: unknown[] = [];
    server.use(
      http.patch("*/v1/organization-settings", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ ...SETTINGS, recordingEnabled: true });
      }),
    );
    const { user } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("switch", { name: "Record every call" }),
    );
    const card = screen
      .getByRole("switch", { name: "Record every call" })
      .closest("form");
    await user.click(
      within(card as HTMLElement).getByRole("button", { name: "Save" }),
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Record every call?",
    });
    expect(sent).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText("Settings saved")).toBeInTheDocument();
    expect(sent).toEqual([
      { recordingEnabled: true, recordingRetentionDays: null },
    ]);
  });

  it("sends the calls settings with the upload in bytes, and offers the export", async () => {
    asUser();
    let sent: unknown;
    server.use(
      http.patch("*/v1/organization-settings", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(SETTINGS);
      }),
    );
    const { user } = openApp(ADDRESS);
    const upload = await screen.findByLabelText("Largest upload (MiB)");
    await user.clear(upload);
    await user.type(upload, "200");
    await user.click(
      within(upload.closest("form") as HTMLElement).getByRole("button", {
        name: "Save",
      }),
    );
    await screen.findByText("Settings saved");
    expect(sent).toMatchObject({ maxUploadSizeBytes: 200 * 1024 * 1024 });
    expect(
      screen.getByRole("link", { name: "Export organization data" }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("/v1/organization-export"),
    );
  });

  it("saves that a member may use only one device", async () => {
    asUser();
    let sent: unknown;
    server.use(
      http.patch("*/v1/organization-settings", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...SETTINGS, singleDevice: true });
      }),
    );
    const { user } = openApp(ADDRESS);
    const one = await screen.findByRole("switch", { name: "One device only" });
    await user.click(one);
    await user.click(
      within(one.closest("form") as HTMLElement).getByRole("button", {
        name: "Save",
      }),
    );
    await screen.findByText("Settings saved");
    expect(sent).toMatchObject({ singleDevice: true });
    expect(
      screen.getByRole("switch", { name: "One device only" }),
    ).toBeChecked();
  });

  it("shows the numbers and that the storage is nearly full", async () => {
    asUser();
    openApp("/administration");
    expect(
      await screen.findByText("The storage is almost full."),
    ).toBeInTheDocument();
  });

  it("shows who did what", async () => {
    asUser();
    openApp("/administration/audit-log");
    expect(await screen.findByText("member.removed")).toBeInTheDocument();
  });

  it("calls a person of the platform only the platform", async () => {
    asUser();
    server.use(
      http.get("*/v1/audit-log-entries", () =>
        HttpResponse.json({
          items: [
            {
              id: "77777777-7777-4777-8777-777777777777",
              actorType: "PLATFORM",
              action: "organization.suspended",
              metadata: {},
              createdAt: "2026-12-01T08:00:00Z",
            },
          ],
        }),
      ),
    );
    openApp("/administration/audit-log");
    expect(await screen.findByText("The platform")).toBeInTheDocument();
    expect(screen.queryByText("Somebody")).toBeNull();
  });
});
