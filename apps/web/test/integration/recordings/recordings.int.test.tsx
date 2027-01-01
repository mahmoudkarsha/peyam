import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { member } from "../../support/administration";
import { problem } from "../../support/answers";
import { DILAN, named, PAIR_ID } from "../../support/calls";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import {
  RECORDING_ID,
  withRecordings,
  type Asked,
} from "../../support/recordings";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

let asked: Asked;
beforeEach(() => {
  asUser();
  asked = withRecordings();
  HTMLMediaElement.prototype.pause = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const rows = async () => {
  await screen.findAllByRole("button", { name: /^More for/ });
  return screen.getAllByRole("row").slice(1);
};
const more = async (index: number) => {
  const row = (await rows())[index];
  if (!row) throw new Error("No such row");
  return within(row).getByRole("button", { name: /^More for/ });
};

describe("the list", () => {
  it("shows what is ready, still running and failed, and what can be done with each", async () => {
    openApp("/recordings");
    const [ready, running, failed] = await rows();
    if (!ready || !running || !failed) throw new Error("Rows are missing");
    expect(ready).toHaveTextContent("Dilan Ferat, Rojda Aram");
    expect(ready).toHaveTextContent("3:20");
    expect(running).toHaveTextContent("Team");
    expect(running).toHaveTextContent("Is being recorded");
    expect(failed).toHaveTextContent("Failed");
    expect(within(ready).getByRole("button", { name: /^Play/ })).toBeVisible();
    expect(within(running).queryByRole("button", { name: /^Play/ })).toBeNull();
    expect(within(failed).queryByRole("button", { name: /^Play/ })).toBeNull();
    // No link is asked for before somebody opens one.
    expect(asked.links).toEqual([]);
  });

  it("is for owners only", async () => {
    asUser({ role: "ADMIN" });
    openApp("/recordings");
    await screen.findByRole("heading", { level: 1 });
    expect(asked.lists).toEqual([]);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("filters by day, state, person and conversation, from its address", async () => {
    server.use(
      http.get("*/v1/members", () =>
        HttpResponse.json({
          items: [member({ userId: DILAN.userId, name: DILAN.name })],
        }),
      ),
    );
    const { user, address } = openApp("/recordings?status=READY&cursor=old");
    await rows();
    expect(asked.lists[0]?.get("status")).toBe("READY");
    expect(await rows()).toHaveLength(1);

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-12-30" },
    });
    await waitFor(() => {
      expect(asked.lists.at(-1)?.get("startedFrom")).toBe(
        new Date(2026, 11, 30).toISOString(),
      );
    });
    // Another filter starts at the first page.
    expect(asked.lists.at(-1)?.has("cursor")).toBe(false);

    await user.click(
      screen.getByRole("button", { name: "Search for a person" }),
    );
    await user.click(await screen.findByRole("button", { name: DILAN.name }));
    await waitFor(() => {
      expect(asked.lists.at(-1)?.get("userId")).toBe(DILAN.userId);
    });
    // The address ends up in the history of the browser.
    expect(address()).not.toContain("Dilan");

    await user.click(await more(0));
    await user.click(
      await screen.findByRole("menuitem", {
        name: "All calls of this conversation",
      }),
    );
    await waitFor(() => {
      expect(asked.lists.at(-1)?.get("conversationId")).toBe(PAIR_ID);
    });
    await user.click(
      screen.getByRole("button", {
        name: named("Only calls with Dilan Ferat"),
      }),
    );
    await waitFor(() => {
      expect(asked.lists.at(-1)?.has("userId")).toBe(false);
    });
  });

  it("says when nothing was found, and takes the filters away", async () => {
    server.use(
      http.get("*/v1/recordings", () => HttpResponse.json({ items: [] }), {
        once: true,
      }),
    );
    const { user, address } = openApp("/recordings?status=FAILED");
    await user.click(
      await screen.findByRole("button", { name: /clear|filters/i }),
    );
    await rows();
    expect(address()).toBe("/recordings");
  });
});

describe("playing", () => {
  const open = async () => {
    const app = openApp("/recordings");
    await app.user.click(
      within((await rows())[0] as HTMLElement).getByRole("button", {
        name: /^Play/,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => {
      expect(dialog.querySelector("video")).not.toBeNull();
    });
    return { ...app, dialog };
  };
  const video = (dialog: HTMLElement) => dialog.querySelector("video");

  it("asks for a link when it is opened, and keeps it nowhere", async () => {
    const { user, client, dialog } = await open();
    expect(asked.links).toEqual([{ use: "PLAY" }]);
    expect(video(dialog)).toHaveAttribute("src", "https://files.test/secret-1");
    await expectAccessible();
    const kept = JSON.stringify([
      client
        .getQueryCache()
        .getAll()
        .map(({ state }) => state.data),
      client
        .getMutationCache()
        .getAll()
        .map(({ state }) => state.data),
      Object.entries(localStorage),
      Object.entries(sessionStorage),
    ]);
    expect(kept).not.toContain("secret-");
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(document.body.innerHTML).not.toContain("secret-");
    });
  });

  it("goes on where it stopped when the link ends in the middle", async () => {
    const { dialog } = await open();
    const before = video(dialog) as HTMLVideoElement;
    before.currentTime = 42;
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 301_000);
    fireEvent.error(before);
    await waitFor(() => {
      expect(video(dialog)).toHaveAttribute(
        "src",
        "https://files.test/secret-2",
      );
    });
    const after = video(dialog) as HTMLVideoElement;
    fireEvent.loadedMetadata(after);
    expect(after.currentTime).toBe(42);
  });

  it("says when the file is broken, instead of asking for ever", async () => {
    const { dialog } = await open();
    fireEvent.error(video(dialog) as HTMLVideoElement);
    await within(dialog).findByText("The recording can't be played.");
    expect(asked.links).toHaveLength(1);
  });

  it("says why there is no link", async () => {
    server.use(
      http.post("*/v1/recordings/:id/links", () =>
        problem(404, "RECORDING_NOT_FOUND"),
      ),
    );
    const { user } = openApp("/recordings");
    await user.click(
      within((await rows())[0] as HTMLElement).getByRole("button", {
        name: /^Play/,
      }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("alert")).not.toBeEmptyDOMElement();
  });
});

it("downloads with a link of its own", async () => {
  const pressed: HTMLAnchorElement[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    pressed.push(this);
  });
  const { user } = openApp("/recordings");
  await user.click(await more(0));
  await user.click(await screen.findByRole("menuitem", { name: "Download" }));
  await waitFor(() => {
    expect(pressed).toHaveLength(1);
  });
  expect(asked.links).toEqual([{ use: "DOWNLOAD" }]);
  expect(pressed[0]?.href).toBe("https://files.test/secret-1");
  expect(pressed[0]?.rel).toBe("noopener noreferrer");
});

it("deletes for good only after a question", async () => {
  const { user } = openApp("/recordings");
  await user.click(await more(0));
  await user.click(
    await screen.findByRole("menuitem", { name: "Delete for good" }),
  );
  const question = await screen.findByRole("alertdialog");
  await user.click(within(question).getByRole("button", { name: "Cancel" }));
  expect(asked.deleted).toEqual([]);

  await user.click(await more(0));
  await user.click(
    await screen.findByRole("menuitem", { name: "Delete for good" }),
  );
  await user.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Delete for good",
    }),
  );
  await screen.findByText("Recording deleted");
  expect(asked.deleted).toEqual([RECORDING_ID]);
});

it("shows who opened which recording", async () => {
  const { user, address } = openApp("/recordings");
  await user.click(await more(0));
  await user.click(
    await screen.findByRole("menuitem", { name: "Who opened it" }),
  );
  await screen.findByText("Played");
  expect(asked.lists.at(-1)?.get("recordingId")).toBe(RECORDING_ID);
  await user.click(screen.getByRole("button", { name: "Only one recording" }));
  await waitFor(() => {
    expect(address()).toBe("/recordings/accesses");
  });
  await user.click(
    screen.getByRole("button", { name: named("Only recording e5e5e5e5") }),
  );
  expect(address()).toContain(RECORDING_ID);
});
