import { randomUUID } from "node:crypto";
import { FileUses } from "@/contexts/chat/features/files/index.js";
import { OnlinePeople } from "@/contexts/chat/features/notifications/application/ports/online-people.js";
import {
  BrowserPush,
  PhonePush,
} from "@/contexts/chat/features/notifications/application/ports/push-channel.js";
import { ChatLive } from "@/contexts/chat/shared/chat-live.js";
import { type Fake, startApp, type TestApp } from "../app.js";
import { FakeFiles } from "../chat/fake-files.js";
import { RecordedLive } from "../chat/recorded-live.js";
import { ask } from "../operations/console.js";
import { type Member, PASSWORD, type Person } from "../people.js";
import { WEB } from "../requests.js";
import { TestBrowser } from "./browser.js";
import { FakePush } from "./fake-push.js";

/** Who is connected, as the test says. */
export class FakeOnlinePeople extends OnlinePeople {
  readonly online = new Set<string>();

  async offlineAmong(_: string, userIds: readonly string[]): Promise<string[]> {
    return Promise.resolve(userIds.filter((id) => !this.online.has(id)));
  }
}

/** The app with push services that only remember, and nobody online. */
export interface PushApp extends TestApp {
  readonly push: FakePush;
  readonly presence: FakeOnlinePeople;
  readonly files: FakeFiles;
}

/** Without the jobs, unless a test is about the whole way. */
export async function startPushApp({
  receives = false,
  fakes = [],
}: {
  readonly receives?: boolean;
  readonly fakes?: readonly Fake[];
} = {}): Promise<PushApp> {
  const push = new FakePush();
  const presence = new FakeOnlinePeople();
  const files = new FakeFiles();
  const live = new RecordedLive();
  const test = await startApp({
    receives,
    fakes: [
      { of: BrowserPush, value: push.browsers },
      { of: PhonePush, value: push.phones },
      { of: OnlinePeople, value: presence },
      { of: ChatLive, value: live },
      { of: FileUses, value: files },
      ...fakes,
    ],
  });
  live.watch(test);
  return { ...test, push, presence, files };
}

/** Subscribes the browser of somebody, and gives the ID and the address. */
export async function subscribe(
  who: Person,
  endpoint = `https://push.example.com/${randomUUID()}`,
): Promise<{ id: string; endpoint: string }> {
  const answer = await who
    .post("/v1/push-subscriptions", { endpoint, keys: new TestBrowser().keys })
    .expect(201);
  return { id: (answer.body as { id: string }).id, endpoint };
}

/** Registers the phone of somebody. */
export async function addPhone(
  who: Person,
  platform: "ANDROID" | "IOS" = "ANDROID",
  token = `token-${randomUUID()}`,
): Promise<{ id: string; token: string }> {
  const answer = await who
    .post("/v1/push-devices", { token, platform })
    .expect(201);
  return { id: (answer.body as { id: string }).id, token };
}

/** The platforms that are registered for somebody. */
export const registeredOf = async ({ id }: { readonly id: string }) =>
  (
    await ask<{ platform: string }>(
      "select platform from chat.push_registrations where user_id = $1 order by platform",
      [id],
    )
  ).map(({ platform }) => platform);

/** The same person, logged in on another device. */
export async function secondDeviceOf(
  test: TestApp,
  member: Member,
): Promise<Member> {
  const { email, organizationId } = member;
  const answer = await test
    .stranger({ Origin: WEB })
    .post("/api/auth/sign-in/email", { email, password: PASSWORD })
    .expect(200);
  const Cookie = (answer.get("Set-Cookie") ?? [])
    .map((line) => line.split(";", 1)[0])
    .join("; ");
  const device = { ...member, ...test.stranger({ Origin: WEB, Cookie }) };
  await device
    .post("/api/auth/organization/set-active", { organizationId })
    .expect(200);
  return device;
}
