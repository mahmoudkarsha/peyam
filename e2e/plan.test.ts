import { expect, type Page } from "@playwright/test";
import {
  composer,
  directChat,
  message,
  openChat,
  say,
  textMessage,
} from "./support/chats.ts";
import { enterConsole } from "./support/console.ts";
import { test } from "./support/test.ts";
import { CONSOLE } from "./stack.config.ts";

/** Says in the console until when the customer has paid. A trial has no days after it. */
async function endPlan(page: Page, customerId: string): Promise<void> {
  await page.goto(`/customers/${customerId}`);
  await page.getByRole("button", { name: "Change the plan" }).click();
  await page.getByLabel("Paid until").fill("2026-01-31");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText("The plan of the customer is saved"),
  ).toBeVisible();
}

test("when the paid time is over, everything can be read and nothing sent", async ({
  platform,
  visit,
  office: { customer, owner, member },
}) => {
  const { page } = member;
  const { page: console } = await visit(platform.admin, { baseURL: CONSOLE });
  await enterConsole(console, platform.admin);
  const id = await directChat(owner.client, member.userId);
  await openChat(page, id);
  await say(page, "See you tomorrow");
  await expect(message(page, "See you")).toContainText("Sent");

  await endPlan(console, customer.id);
  await page.reload();

  await expect(page.getByText("The plan has ended.")).toBeVisible();
  await expect(message(page, "See you tomorrow")).toBeVisible();
  await expect(composer(page)).toBeHidden();
  const answer = await member.client.send(
    "POST",
    `/v1/conversations/${id}/messages`,
    textMessage("One more"),
  );
  expect(answer.status()).toBe(403);
  expect(await answer.json()).toMatchObject({ code: "SUBSCRIPTION_ENDED" });
});
