import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { administrationAnswers } from "../../support/administration";
import { problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, NEWROZ, SAHEL } from "../../support/world";

const ADDRESS = "/administration/settings";
const NAME = "Delete organization";

/** Opens the question and types the name of the organization into it. */
async function ask(typed = SAHEL.name) {
  const app = openApp(ADDRESS);
  await app.user.click(await screen.findByRole("button", { name: NAME }));
  const dialog = await screen.findByRole("alertdialog", {
    name: new RegExp(`^Delete .*${SAHEL.name}.*\\?$`),
  });
  await app.user.type(within(dialog).getByRole("textbox"), typed);
  const confirm = within(dialog).getByRole("button", { name: NAME });
  return { ...app, dialog, confirm };
}

function deletes(then: () => void) {
  const deleted: string[] = [];
  server.use(
    http.delete("*/v1/organizations/:id", ({ params }) => {
      deleted.push(String(params["id"]));
      then();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return deleted;
}

describe("deleting an organization", () => {
  beforeEach(() => {
    server.use(...administrationAnswers());
  });

  it("is not offered to an admin", async () => {
    asUser({ role: "ADMIN" });
    openApp(ADDRESS);
    expect(await screen.findByText("Calls")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: NAME }),
    ).not.toBeInTheDocument();
  });

  it("needs the whole name, says what happens, and leads to no organization", async () => {
    asUser();
    const deleted = deletes(() => {
      asUser({ organizations: [] });
    });
    const { user, dialog, confirm, address } = await ask("Sah");
    expect(dialog).toHaveTextContent("After 30 days");
    expect(dialog).toHaveTextContent("only the operator");
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "el");
    await user.click(confirm);
    await waitFor(() => {
      expect(address()).toBe("/no-organization");
    });
    expect(deleted).toEqual([SAHEL.id]);
  });

  it("leads to the other organization of somebody who has one", async () => {
    asUser({ organizations: [SAHEL, NEWROZ] });
    deletes(() => {
      asUser({ organizations: [NEWROZ] });
    });
    const { user, confirm, address } = await ask();
    await user.click(confirm);
    expect(
      await screen.findByText(new RegExp(`${SAHEL.name}.* was deleted$`)),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
  });

  it.each([
    [403, "ORGANIZATION_SUSPENDED", "Your organization is suspended."],
    [403, "FORBIDDEN", "You are not allowed to do that."],
    [404, "NOT_FOUND", "This doesn't exist any more."],
    [429, "RATE_LIMITED", "That was too fast."],
  ] as const)("says why it was refused: %s %s", async (status, code, text) => {
    asUser();
    server.use(
      http.delete("*/v1/organizations/:id", () => problem(status, code)),
    );
    const { user, dialog, confirm } = await ask();
    await user.click(confirm);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
  });
});
