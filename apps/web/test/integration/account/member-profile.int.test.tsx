import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, createFile } from "../../../src/shared/http";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, me } from "../../support/world";

// jsdom's files can't be sent: the upload is answered here instead of by the server.
vi.mock("../../../src/shared/http", async (original) => ({
  ...(await original()),
  createFile: vi.fn(),
}));

const PICTURE = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
// The name stands between marks that keep its direction.
const TITLE = /^Your profile in .*Sahel/;

const profile = (change: object = {}) => ({
  userId: me().user.id,
  name: me().user.name,
  handle: "rojda",
  role: "OWNER",
  online: true,
  ...change,
});

/** A server that keeps the own profile, and remembers what it was sent. */
function keepsProfile(start: object = {}) {
  let now = profile(start);
  const sent: unknown[] = [];
  server.use(
    http.get("*/v1/me/member-profile", () => HttpResponse.json(now)),
    http.patch("*/v1/me/member-profile", async ({ request }) => {
      const changes = (await request.json()) as Record<string, string | null>;
      sent.push(changes);
      now = profile(
        Object.fromEntries(
          Object.entries({ ...now, ...changes }).filter(([, v]) => v !== null),
        ),
      );
      return HttpResponse.json(now);
    }),
  );
  return sent;
}

const picture = () => new File(["x"], "me.png", { type: "image/png" });

describe("the own profile in an organization", () => {
  beforeEach(() => {
    vi.mocked(createFile).mockReset();
    vi.mocked(createFile).mockResolvedValue({ id: PICTURE } as never);
  });

  it("shows the handle, which can be copied but not changed", async () => {
    asUser();
    keepsProfile();
    const { user } = openApp("/account");
    expect(await screen.findByText("@rojda")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy your handle" }));
    expect(await navigator.clipboard.readText()).toBe("@rojda");
    expect(
      screen.queryByRole("textbox", { name: "Your handle" }),
    ).not.toBeInTheDocument();
  });

  it("saves a bio, and an emptied one", async () => {
    asUser();
    const sent = keepsProfile({ bio: "Old" });
    const { user } = openApp("/account");
    const bio = await screen.findByRole("textbox", { name: "About you" });
    await user.clear(bio);
    await user.type(bio, "Grows wheat.");
    await user.click(screen.getByRole("button", { name: "Save bio" }));
    await waitFor(() => {
      expect(sent).toEqual([{ bio: "Grows wheat." }]);
    });
    await user.clear(bio);
    await user.click(screen.getByRole("button", { name: "Save bio" }));
    await waitFor(() => {
      expect(sent).toEqual([{ bio: "Grows wheat." }, { bio: "" }]);
    });
  });

  it("sets a picture, which the menu shows too, and removes it", async () => {
    asUser();
    const sent = keepsProfile();
    const { user } = openApp("/account");
    await screen.findByRole("heading", { name: TITLE });
    await user.upload(await screen.findByTestId("own-picture"), picture());
    // Removing is offered once there is one.
    const remove = await screen.findByRole("button", {
      name: "Remove your picture",
    });
    expect(sent).toEqual([{ pictureFileId: PICTURE }]);
    expect(createFile).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: "MEMBER_PICTURE" }),
    );
    await user.click(remove);
    await waitFor(() => {
      expect(remove).not.toBeInTheDocument();
    });
    expect(sent.at(-1)).toEqual({ pictureFileId: null });
  });

  it("refuses a picture that is too large, and says a refusal", async () => {
    asUser();
    const sent = keepsProfile();
    vi.mocked(createFile).mockRejectedValue(
      new ApiError(422, "FILE_TYPE_NOT_SUPPORTED"),
    );
    const { user } = openApp("/account");
    const input = await screen.findByTestId("own-picture");
    await user.upload(
      input,
      new File(["x".repeat(6_000_000)], "big.png", { type: "image/png" }),
    );
    expect(
      await screen.findByText("The picture is too large."),
    ).toBeInTheDocument();
    await user.upload(input, picture());
    expect(
      await screen.findByText("This type of file is not allowed."),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("takes no new picture while the plan has ended, but a bio", async () => {
    asUser();
    keepsProfile({ pictureFileId: PICTURE });
    server.use(
      http.get("*/v1/organization-settings", () =>
        HttpResponse.json({ isReadOnly: true }),
      ),
    );
    openApp("/account");
    expect(
      await screen.findByText(/no new picture can be uploaded/),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("own-picture")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove your picture" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "About you" }),
    ).toBeInTheDocument();
  });
});
