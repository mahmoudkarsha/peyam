import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { StorageLimits } from "@/contexts/chat/features/files/application/ports/storage-limits.js";
import { StorageAudit } from "@/contexts/chat/features/files/application/storage-audit.js";
import { StorageRoom, StorageUsage } from "@/contexts/chat/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  pdf,
  send,
  sent,
  sentPhoto,
  type ShownFile,
} from "../../../support/chat/files.js";
import { asOwner } from "../../../support/databases.js";
import { logged } from "../../../support/logged.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

const limits = {
  of: vi.fn(async (): Promise<number | undefined> =>
    Promise.resolve(undefined),
  ),
  note: async () => Promise.resolve(),
};

let test: TestApp;
let mia: Member;
beforeAll(async () => {
  const fakes = [{ of: StorageLimits, value: limits }];
  test = await startApp({ receives: false, fakes });
});
beforeEach(async () => {
  limits.of.mockResolvedValue(undefined);
  mia = await test.people.member("member");
});
afterAll(async () => test.app.close());

const used = async ({ organizationId }: Member) =>
  test.app.get(StorageUsage).usedBytes(organizationId);
const upload = (who: Member, sizeBytes: number) =>
  who.post("/v1/file-uploads", {
    name: "a.pdf",
    contentType: "application/pdf",
    sizeBytes,
  });

describe("the storage of an organization", () => {
  it("counts every size of a photo, and what is still to come", async () => {
    expect(await used(mia)).toBe(0);
    const content = pdf();
    await sent(mia, content);
    await upload(mia, 1000).expect(201);
    const before = await used(mia);
    expect(before).toBe(content.length + 1000);

    const id = await sentPhoto(mia);

    const [row] = await asOwner<{ sum: string }>(
      mia.organizationId,
      "select sum(size_bytes) as sum from chat.file_pictures where file_id = $1",
      [id],
    );
    expect(await used(mia)).toBe(before + Number(row?.sum));
    await mia.delete(`/v1/files/${id}`).expect(204);
    expect(await used(mia)).toBe(before);
  });

  it("is never over its limit, also with many at the same moment", async () => {
    limits.of.mockResolvedValue(2500);

    const answers = await Promise.all(
      [1000, 1000, 1000, 1000].map(async (size) => upload(mia, size)),
    );

    expect(answers.map(outcomeOf).filter((each) => each !== "201")).toEqual(
      answers
        .map(outcomeOf)
        .filter((each) => each === "403 PLAN_LIMIT_REACHED"),
    );
    expect(answers.filter(({ status }) => status === 201)).toHaveLength(2);
    expect(await used(mia)).toBe(2000);
    const full = await send(mia, Buffer.alloc(501, "a"), { name: "a.txt" });
    expect(full.body).toMatchObject({
      planLimit: { name: "STORAGE_BYTES", value: 2500 },
    });
  });

  it("is looked at again when the upload is complete", async () => {
    const { file } = (await upload(mia, 1000).expect(201)).body as {
      file: ShownFile;
    };
    limits.of.mockResolvedValue(999);

    const late = await mia.post(`/v1/files/${file.id}/complete`);

    expect(outcomeOf(late)).toBe("403 PLAN_LIMIT_REACHED");
    limits.of.mockResolvedValue(1000);
    await mia.post(`/v1/files/${file.id}/complete`).expect(204);
  });

  it("has the recordings in the same number, without a word about them", async () => {
    const { organizationId } = mia;
    const room = test.app.get(StorageRoom);
    limits.of.mockResolvedValue(100);

    await room.countRecording(organizationId, 90);

    expect(await used(mia)).toBe(90);
    expect(await room.hasRoomFor(organizationId, 10)).toBe(true);
    expect(await room.hasRoomFor(organizationId, 11)).toBe(false);
    await room.countRecording(organizationId, -90);
    expect(await used(mia)).toBe(0);
  });

  it("is counted again once a day, and a wrong number is told and put right", async () => {
    await sent(mia, pdf());
    const right = await used(mia);
    await asOwner(
      mia.organizationId,
      "update chat.storage_usages set file_bytes = file_bytes + 7",
    );

    const lines = await logged(async () => test.app.get(StorageAudit).run());

    expect(lines).toContain("was counted wrong");
    expect(await used(mia)).toBe(right);
  });
});
