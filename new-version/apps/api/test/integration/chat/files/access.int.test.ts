import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import { ChatFileReader } from "@/contexts/chat/features/file-access/index.js";
import { FileUses } from "@/contexts/chat/features/files/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  pdf,
  send,
  sent,
  sentPhoto,
  shown,
} from "../../../support/chat/files.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

const PROFILE = "/v1/me/member-profile";

let test: TestApp;
let uses: FileUses;
let mia: Member;
let tom: Member;
let stranger: Member;
/** Who sees a file because of a conversation. What it really answers is tested with the conversations. */
let maySee: MockInstance<ChatFileReader["maySee"]>;
beforeAll(async () => {
  test = await startApp({ receives: false });
  uses = test.app.get(FileUses);
  maySee = vi.spyOn(test.app.get(ChatFileReader), "maySee");
  mia = await test.people.member("member");
  tom = await test.people.member("owner", mia);
  stranger = await test.people.member("owner");
});
beforeEach(() => {
  maySee.mockReset().mockResolvedValue(false);
});
afterAll(async () => test.app.close());

const by = ({ organizationId, id }: Member) => ({ organizationId, userId: id });
/** Every way to reach a file, as the status and the code. */
const tries = async (who: Member, id: string) => [
  outcomeOf(await who.get(`/v1/files/${id}`)),
  outcomeOf(await who.get(`/v1/files/${id}/content`)),
  outcomeOf(await who.delete(`/v1/files/${id}`)),
  outcomeOf(await who.post(`/v1/files/${id}/complete`)),
];
const NOTHING = Array(4).fill("404 FILE_NOT_FOUND");

describe("a file", () => {
  it("is there only for who uploaded it, until it is used", async () => {
    const id = await sentPhoto(mia);

    expect(await tries(tom, id)).toEqual(NOTHING);
    expect(await tries(stranger, id)).toEqual(NOTHING);
    expect(await tries(mia, randomUUID())).toEqual(NOTHING);
    await shown(mia, id);
  });

  it("that was sent is there for who sees it in the chat, and for nobody else", async () => {
    const id = await sentPhoto(mia);
    maySee.mockResolvedValue(true);
    // Not sent yet, so nobody is asked.
    expect(await tries(tom, id)).toEqual(NOTHING);
    await uses.take(by(mia), id, "MESSAGE");

    await shown(tom, id);

    expect(maySee.mock.calls).toEqual([[by(tom), id]]);
    // Whatever is answered: another organization has no such file, and only who uploaded it deletes it.
    expect(await tries(stranger, id)).toEqual(NOTHING);
    expect((await tries(tom, id))[2]).toBe("404 FILE_NOT_FOUND");
    maySee.mockResolvedValue(false);
    expect(await tries(tom, id)).toEqual(NOTHING);
  });
});

describe("using a file", () => {
  it("works only with an own, checked one for this purpose", async () => {
    const code = async (who: Member, id: string) =>
      uses.take(by(who), id, "MESSAGE").then(
        () => "OK",
        (error: unknown) => (error as { code: string }).code,
      );
    const waits = await sent(mia, pdf());

    expect([
      await code(mia, await sentPhoto(mia)),
      await code(tom, await sentPhoto(mia)),
      await code(stranger, await sentPhoto(mia)),
      await code(mia, await sentPhoto(mia, "MEMBER_PICTURE")),
      await code(mia, randomUUID()),
      await code(mia, waits.id),
    ]).toEqual([
      "OK",
      ...Array<string>(4).fill("FILE_NOT_USABLE"),
      "FILE_NOT_READY",
    ]);
  });

  it("keeps it until nothing uses it any more", async () => {
    const id = await sentPhoto(mia);
    await uses.take(by(mia), id, "MESSAGE");
    // The same file in a second message.
    const again = await uses.take(by(mia), id, "MESSAGE");
    expect(JSON.stringify(again)).not.toContain("organizations/");
    const kept = await mia.delete(`/v1/files/${id}`);
    expect(outcomeOf(kept)).toBe("409 FILE_IN_USE");

    // Another organization gives nothing free.
    await uses.release(stranger.organizationId, [id]);
    await shown(mia, id);
    await uses.release(mia.organizationId, [id]);

    await mia.get(`/v1/files/${id}`).expect(404);
  });
});

describe("the picture of a person", () => {
  it("is there for the whole organization, and goes when there is a new one", async () => {
    const first = await sentPhoto(mia, "MEMBER_PICTURE");
    await mia.patch(PROFILE, { pictureFileId: first }).expect(200);
    await shown(tom, first);
    expect(await tries(stranger, first)).toEqual(NOTHING);
    const list = await tom.get("/v1/members").expect(200);
    expect(JSON.stringify(list.body)).toContain(first);

    const second = await sentPhoto(mia, "MEMBER_PICTURE");
    const answer = await mia.patch(PROFILE, { pictureFileId: second });

    expect(answer.body).toMatchObject({ pictureFileId: second });
    await tom.get(`/v1/files/${first}`).expect(404);
    const removed = await mia.patch(PROFILE, { pictureFileId: null });
    expect(removed.body).not.toHaveProperty("pictureFileId");
    await mia.get(`/v1/files/${second}`).expect(404);
  });

  it("is an own photo for that purpose of at most 5 MB", async () => {
    const purpose = "MEMBER_PICTURE";
    const answers = [
      await mia.patch(PROFILE, {
        pictureFileId: await sentPhoto(tom, purpose),
      }),
      await mia.patch(PROFILE, { pictureFileId: await sentPhoto(mia) }),
      await send(mia, pdf(), { purpose }),
      await send(mia, Buffer.alloc(5 * 1024 * 1024 + 1), { purpose }),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "422 FILE_NOT_USABLE",
      "422 FILE_NOT_USABLE",
      "422 FILE_TYPE_NOT_SUPPORTED",
      "422 FILE_TOO_LARGE",
    ]);
  });

  it("is one of two that are chosen at the same moment, and the other is deleted", async () => {
    const ids = [
      await sentPhoto(mia, "MEMBER_PICTURE"),
      await sentPhoto(mia, "MEMBER_PICTURE"),
    ];

    await Promise.all(
      ids.map(async (pictureFileId) =>
        mia.patch(PROFILE, { pictureFileId }).expect(200),
      ),
    );

    const left = await Promise.all(
      ids.map(async (id) => (await mia.get(`/v1/files/${id}`)).status),
    );
    expect(left.toSorted((one, other) => one - other)).toEqual([200, 404]);
  });

  it("goes with the membership", async () => {
    const leaver = await test.people.member("member", mia);
    const id = await sentPhoto(leaver, "MEMBER_PICTURE");
    await leaver.patch(PROFILE, { pictureFileId: id }).expect(200);
    await shown(tom, id);

    await tom.delete(`/v1/members/${leaver.id}`).expect(204);

    await tom.get(`/v1/files/${id}`).expect(404);
  });
});
