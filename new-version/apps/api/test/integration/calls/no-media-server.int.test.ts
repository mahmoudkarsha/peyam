import { afterAll, beforeAll, expect, it } from "vitest";
import { RecordingSpace } from "@/contexts/calls/features/recordings/application/ports/recording-space.js";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import type { Fake, TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { outcomeOf } from "../../support/organizations/members.js";

/** A server without the settings `LIVEKIT_*`, with our own code for that and no stand-in. */
class NoMediaServer extends CallWorld {
  override servers(): Fake[] {
    return [
      { of: RecordingSpace, value: this.space },
      { of: FileStorage, value: this.storage },
    ];
  }
}

const world = new NoMediaServer();
let test: TestApp;

beforeAll(async () => {
  test = await world.start();
});
afterAll(async () => test.app.close());

async function two() {
  const ana = await test.people.member("member");
  const ben = await test.people.member("member", ana);
  return { ana, ben };
}

it("lets one person call the other, from the first ring to the message", async () => {
  const { ana, ben } = await two();
  const conversationId = world.conversations.add("DIRECT", [ana.id, ben.id]);
  const [anasPhone, bensPhone] = [world.phoneOf(ana), world.phoneOf(ben)];

  const order = { conversationId, video: true };
  const reply = await anasPhone.send("CALL_START", order);
  const { callId } = (reply as { connection: { callId: string } }).connection;
  await anasPhone.send("CALL_OFFER", { callId, offer: "sdp-of-ana" });
  await bensPhone.send("CALL_ANSWER", { callId, answer: "sdp-of-ben" });

  const path = `/v1/calls/${callId}`;
  const seen = await ana.get(path).expect(200);
  expect(seen.body).toMatchObject({ status: "ONGOING", route: "DIRECT" });
  await bensPhone.send("CALL_HANG_UP", { callId });
  await ana.get(path).expect(404);
  await expect
    .poll(() => world.messages.written.get(callId)?.outcome)
    .toBe("COMPLETED");
});

it("refuses a call of a group, and an event", async () => {
  const { ana, ben } = await two();
  const conversationId = world.conversations.add("GROUP", [ana.id, ben.id]);

  const call = await ana.post("/v1/calls", { conversationId, video: false });
  const event = await test.stranger().post("/v1/media-server-events", {});

  expect(outcomeOf(call)).toBe("503 MEDIA_SERVER_UNAVAILABLE");
  expect(outcomeOf(event)).toBe("503 MEDIA_SERVER_UNAVAILABLE");
});
