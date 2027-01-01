import { randomUUID } from "node:crypto";
import { expect, type PlaywrightWorkerArgs } from "@playwright/test";
import { API, WEB } from "../addresses.config.ts";
import { textMessage, newGroup } from "./chats.ts";
import { Client } from "./client.ts";
import { type Customer, newCustomer, newMember } from "./offices.ts";
import { from, newPerson, type Person } from "./people.ts";

/** A call that was recorded, and is over. */
export interface Recorded {
  /** The parameters of the contract's addresses, with what is really there. */
  ids: Readonly<Record<string, string>>;
  /** The link that the owner gets, and what stands behind it. */
  link: string;
  content: string;
  /** What the platform must never see. */
  secrets: readonly string[];
}

type Playwright = PlaywrightWorkerArgs["playwright"];

/** An organization with a group, a message, a file and a recording. */
export async function newRecording(
  playwright: Playwright,
  platform: Client,
): Promise<Recorded> {
  const boss = newPerson("Rojda Owner");
  const colleague = newPerson("Mîrza Member");
  const owner = await clientOf(playwright, boss);
  const member = await clientOf(playwright, colleague);
  const customer = await newCustomer(platform, owner, boss);
  const { userId } = await newMember(owner, member, customer, colleague);
  const groupName = `Recipes ${randomUUID()}`;
  const conversationId = await newGroup(owner, groupName, [userId]);
  const chat = await writtenIn(member, conversationId);
  const call = await recordedCall(owner, member, conversationId);
  return {
    ids: {
      ...idsOf(customer, userId),
      ...chat.ids,
      ...call.ids,
      conversationId,
    },
    link: call.link,
    content: call.content,
    secrets: [groupName, conversationId, ...chat.secrets, ...call.secrets],
  };
}

async function clientOf(
  playwright: Playwright,
  person: Person,
): Promise<Client> {
  const request = await playwright.request.newContext({
    extraHTTPHeaders: from(person),
  });
  return new Client(request, API, WEB);
}

const idsOf = ({ id, organizationId }: Customer, userId: string) => ({
  customerId: id,
  organizationId,
  userId,
});

/** A message with a secret, and a file. */
async function writtenIn(member: Client, conversationId: string) {
  const text = `The secret is ${randomUUID()}`;
  const { id: messageId } = await member.call<{ id: string }>(
    "POST",
    `/v1/conversations/${conversationId}/messages`,
    textMessage(text),
  );
  const name = `recipe-${randomUUID()}.txt`;
  const fileId = await member.upload(name, text);
  return {
    ids: { messageId, fileId },
    secrets: [text, messageId, name, fileId],
  };
}

interface Kept {
  id: string;
  callId: string;
}

/** A call of the two that the owner has recorded. The stand-in for Egress in recorder/ makes the file. */
async function recordedCall(
  owner: Client,
  member: Client,
  conversationId: string,
) {
  await owner.call("PATCH", "/v1/organization-settings", {
    recordingEnabled: true,
  });
  const { callId } = await member.call<{ callId: string }>(
    "POST",
    "/v1/calls",
    { conversationId, video: true },
  );
  await owner.call("POST", `/v1/calls/${callId}/join`);
  await owner.call("POST", `/v1/calls/${callId}/end`);
  const recordingId = await readyRecording(owner);
  const { url: link } = await owner.call<{ url: string }>(
    "POST",
    `/v1/recordings/${recordingId}/links`,
    { use: "DOWNLOAD" },
  );
  const content = await (await fetch(link)).text();
  const key = new URL(link).pathname.split("/recordings/")[1] ?? "";
  return {
    ids: { callId, recordingId },
    link,
    content,
    secrets: [callId, recordingId, key, "what was said"],
  };
}

async function readyRecording(owner: Client): Promise<string> {
  let found: Kept | undefined;
  await expect(async () => {
    const { items } = await owner.call<{ items: Kept[] }>(
      "GET",
      "/v1/recordings?status=READY",
    );
    found = items[0];
    expect(found).toBeDefined();
  }).toPass({ timeout: 30_000 });
  return found?.id ?? "";
}
