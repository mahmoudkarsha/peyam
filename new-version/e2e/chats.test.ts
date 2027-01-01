import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import {
  composer,
  directChat,
  inList,
  message,
  openChat,
  say,
} from "./support/chats.ts";
import { linkInEmail } from "./support/mail.ts";
import { newPerson } from "./support/people.ts";
import { test } from "./support/test.ts";

test("somebody who is invited by email joins, and is written to", async ({
  request,
  visit,
  office: { owner },
}) => {
  const guest = newPerson("Gulan Guest");
  const { page } = await visit(guest);

  await owner.page.goto("/administration/members");
  await owner.page.getByRole("button", { name: "Invite" }).click();
  await owner.page.getByLabel("Email", { exact: true }).fill(guest.email);
  await owner.page.getByRole("button", { name: "Send invitation" }).click();
  await page.goto(await linkInEmail(request, guest.email));
  await page.getByLabel("Your name").fill(guest.name);
  await page.getByLabel("Password", { exact: true }).fill(guest.password);
  await page.getByRole("button", { name: "Create account and join" }).click();
  await expect(
    page.getByRole("heading", { name: "Chats", exact: true }),
  ).toBeVisible();

  await owner.page.goto("/chats");
  await owner.page.getByRole("button", { name: "New", exact: true }).click();
  await owner.page.getByRole("menuitem", { name: "New chat" }).click();
  await owner.page.getByLabel("Handle").fill(guest.handle);
  await owner.page.getByRole("button", { name: "Add contact" }).click();
  await say(owner.page, "Welcome to the bakery");
  await expect(inList(page, "Rojda Owner")).toContainText("Welcome");
});

test("two people write to each other, and see what was read", async ({
  office: { owner, member },
}) => {
  const id = await directChat(owner.client, member.userId);
  await openChat(owner.page, id);
  await member.page.goto("/chats");

  await say(owner.page, "Is the bread ready?");
  const row = inList(member.page, "Rojda Owner");
  await expect(row).toContainText("1 unread message");
  await expect(message(owner.page, "Is the bread")).toContainText("Delivered");

  await row.click();
  await expect(message(member.page, "Is the bread")).toBeVisible();
  await expect(row).not.toContainText("unread");
  await expect(message(owner.page, "Is the bread")).toContainText("Read");
});

test("an answer quotes the message, and a file arrives as it was sent", async ({
  office: { owner, member },
}) => {
  const id = await directChat(owner.client, member.userId);
  await openChat(owner.page, id);
  await openChat(member.page, id);
  await say(owner.page, "Is the bread ready?");

  const question = message(member.page, "Is the bread");
  await question.hover();
  await question.getByRole("button", { name: /^Actions/ }).click();
  await member.page.getByRole("menuitem", { name: "Reply" }).click();
  await say(member.page, "In ten minutes");
  const answer = message(owner.page, "In ten minutes");
  await expect(answer).toContainText("Is the bread ready?");

  await composer(member.page).focus();
  await member.page.getByTestId("attach").setInputFiles({
    name: "prices.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("bread 2, cake 5"),
  });
  const arrives = owner.page.waitForEvent("download");
  const file = message(owner.page, "prices.txt");
  await file.getByRole("button", { name: /^Download/ }).click();
  const saved = await (await arrives).path();
  expect(await readFile(saved, "utf8")).toBe("bread 2, cake 5");
});
