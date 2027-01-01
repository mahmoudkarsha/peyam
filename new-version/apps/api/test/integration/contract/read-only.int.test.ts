import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { ReadOnlyCheck } from "@/shared/authorization/read-only.js";
import { LiveMessages } from "@/shared/live/messages/live-messages.js";
import { startApp, type TestApp } from "../../support/app.js";
import { outcomeOf } from "../../support/organizations/members.js";
import {
  agree,
  LONG_AGO_MS,
} from "../../support/organizations/subscriptions.js";
import type { Member } from "../../support/people.js";
import { call, operationsOfContract, writtenOperations } from "./contract.js";

/** What an organization whose plan has ended can still do besides reading. Whoever adds something here says why in the check. */
const STILL_WORKS = [
  "acceptOrganizationInvitation",
  "confirmRecordingNotice",
  "createLiveTicket",
  "createPushDevice",
  "createPushSubscription",
  "createRecordingLink",
  "deleteConversation",
  "deleteFile",
  "deleteMessage",
  "deleteOrganization",
  "deletePushDevice",
  "deletePushSubscription",
  "deleteRecording",
  "endAllMemberSessions",
  "endCall",
  "endMemberSessions",
  "inspectOrganizationInvitation",
  "joinCall",
  "leaveOrganization",
  "muteParticipant",
  "rejectCall",
  "removeConversationMember",
  "removeMember",
  "removeParticipant",
  "revokeOrganizationInvitation",
  "revokeOtherSessions",
  "revokeSession",
  "signUpWithOrganizationInvitation",
  "updateMe",
  "updateMyMemberProfile",
  "updateOrganizationSettings",
  "updateReceipt",
];
/** The same for the messages of a live connection. */
const STILL_WORK_LIVE = [
  "CALL_ANSWER",
  "CALL_HANG_UP",
  "CALL_OFFER",
  "CALL_REJECT",
  "ICE_CANDIDATE_SEND",
  "POKE_SEND",
  "RECEIPT_SEND",
  "SCREEN_SHARING_SEND",
  "TYPING_SEND",
];

let test: TestApp;
let owner: Member;
beforeAll(async () => {
  test = await startApp({ receives: false });
  owner = await test.people.member("owner");
  await agree(owner.organizationId, { endsInMs: LONG_AGO_MS });
});
afterAll(async () => test.app.close());

/** What changes something for somebody who works in an organization. */
const changing = writtenOperations().filter(
  ({ method, ofConsole, logins }) =>
    method !== "get" && !ofConsole && logins.length > 0,
);
const open = writtenOperations().filter(
  ({ method, logins }) => method !== "get" && logins.length === 0,
);

/** Whether the check lets it through, for an organization whose plan has ended. */
const passes = async (ask: Promise<void>) =>
  ask.then(
    () => true,
    () => false,
  );

describe("when the plan has ended", () => {
  it("exactly these operations of the whole contract still work, built or not", async () => {
    const check = test.app.get(ReadOnlyCheck);
    const through: string[] = [];
    for (const { id, method, address } of [...changing, ...open]) {
      const path = address.replaceAll(/\{(\w+)\}/g, ":$1");
      const asked = check.refuseRequest(
        owner.organizationId,
        method.toUpperCase(),
        path,
      );
      // oxlint-disable-next-line no-await-in-loop -- one after the other is enough for a list
      if (await passes(asked)) through.push(id);
    }

    expect(through.toSorted()).toEqual(STILL_WORKS.toSorted());
  });

  it("every other one that is built says so over HTTP, and everything can be read", async () => {
    const wrong: string[] = [];
    for (const operation of operationsOfContract()) {
      if (operation.ofConsole || operation.logins.length === 0) continue;
      const isRefused =
        operation.method !== "get" && !STILL_WORKS.includes(operation.id);
      // oxlint-disable-next-line no-await-in-loop -- one after the other, or the app is too busy to answer
      const outcome = outcomeOf(await call(owner, operation));
      if (outcome.includes("SUBSCRIPTION_ENDED") !== isRefused)
        wrong.push(`${operation.id}: ${outcome}`);
      // Those end what the owner needs for the rest.
      if (operation.id === "deleteOrganization") break;
    }

    expect(wrong).toEqual([]);
  }, 60_000);

  it("refuses an endpoint that nobody has thought about", async () => {
    const check = test.app.get(ReadOnlyCheck);

    expect(
      await passes(
        check.refuseRequest(owner.organizationId, "POST", "/v1/something-new"),
      ),
    ).toBe(false);
  });

  it("the same holds for every live message that clients send", async () => {
    const check = test.app.get(ReadOnlyCheck);
    const through: string[] = [];
    const types = typesThatClientsSend();
    for (const type of [...types, "SOMETHING_NEW"])
      // oxlint-disable-next-line no-await-in-loop
      if (await passes(check.refuseMessage(owner.organizationId, type)))
        through.push(type);

    expect(types.length).toBeGreaterThan(10);
    expect(through.toSorted()).toEqual(STILL_WORK_LIVE);
  });

  it("a live message goes through that check before its feature", async () => {
    const messages = test.app.get(LiveMessages);
    const limit = { name: "test-only", count: 5, seconds: 10 };
    messages.on(
      { type: "TEST_ONLY", needs: "message:read", body: Object, limit },
      () => Promise.reject(new Error("it got through")),
    );
    const caller = {
      id: owner.id,
      organizationId: owner.organizationId,
      permissions: ["message:read"],
    };

    const answer = await messages.answer("TEST_ONLY", {}, {
      caller,
      connectionId: "1",
    } as never);

    expect(answer).toMatchObject({
      ok: false,
      problem: { code: "SUBSCRIPTION_ENDED" },
    });
  });
});

/** As in `contracts/asyncapi.yaml`: what the server receives. */
function typesThatClientsSend(): string[] {
  const { operations } = parse(
    readFileSync(
      new URL("../../../../../contracts/asyncapi.yaml", import.meta.url),
      "utf8",
    ),
  ) as {
    operations: Record<
      string,
      { action: string; messages: { $ref: string }[] }
    >;
  };
  return Object.values(operations)
    .filter(({ action }) => action === "receive")
    .flatMap(({ messages }) => messages.map(({ $ref }) => $ref))
    .map((ref) =>
      (ref.split("/").at(-1) ?? "")
        .replaceAll(/[A-Z]/g, (letter) => `_${letter}`)
        .toUpperCase(),
    );
}
