import { randomUUID } from "node:crypto";
import { expect, type Locator, type Page } from "@playwright/test";
import type { Client } from "./client.ts";

/** Opens the direct chat of these two, and gives its ID. */
export async function directChat(
  client: Client,
  otherUserId: string,
): Promise<string> {
  const { id } = await client.call<{ id: string }>(
    "PUT",
    `/v1/direct-conversations/${otherUserId}`,
  );
  return id;
}

/** Makes a group of the person who asks and the others, and gives its ID. */
export async function newGroup(
  client: Client,
  name: string,
  memberUserIds: string[],
): Promise<string> {
  const { id } = await client.call<{ id: string }>(
    "POST",
    "/v1/conversations",
    {
      type: "GROUP",
      name,
      memberUserIds,
    },
  );
  return id;
}

/** What a message needs when it isn't written in the page. */
export const textMessage = (text: string) => ({
  clientMessageId: randomUUID(),
  type: "TEXT",
  text,
});

/** Opens a conversation, and waits until one can write in it. */
export async function openChat(page: Page, id: string): Promise<void> {
  await page.goto(`/chats/${id}`);
  await expect(composer(page)).toBeVisible();
}

/** The field to write in. */
export const composer = (page: Page): Locator =>
  page.getByRole("textbox", { name: "Write a message…" });

/** Writes a message and sends it. */
export async function say(page: Page, text: string): Promise<void> {
  await composer(page).fill(text);
  await composer(page).press("Enter");
}

/** One message of the open conversation, by a part of it. */
export const message = (page: Page, text: string): Locator =>
  page
    .getByRole("region", { name: "Messages" })
    .getByRole("listitem")
    .filter({ hasText: text });

/** One conversation in the list beside it. */
export const inList = (page: Page, title: string): Locator =>
  page.getByRole("link").filter({ hasText: title });
