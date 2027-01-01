import { randomUUID } from "node:crypto";
import type { StartedTestContainer } from "testcontainers";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CheckFiles } from "@/contexts/chat/features/files/application/check-files.service.js";
import { CleanUp } from "@/contexts/chat/features/files/application/clean-up.service.js";
import { FileErasure } from "@/contexts/chat/features/files/application/file-erasure.js";
import { FileScanner } from "@/shared/file-storage/check/file-scanner.js";
import { folderOf } from "@/shared/file-storage/file-key.js";
import { S3FileStorage } from "@/shared/file-storage/s3/s3-file-storage.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  checked,
  keysOf,
  pdf,
  sentPhoto,
  shown,
  type ShownFile,
  storedIn,
} from "../../../support/chat/files.js";
import { asOwner } from "../../../support/databases.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";
import { startStorage } from "../../../support/storage-container.js";

interface Started {
  readonly file: ShownFile;
  readonly uploadUrl: string;
}

let container: StartedTestContainer;
let storage: S3FileStorage;
let test: TestApp;
let mia: Member;
beforeAll(async () => {
  const started = await startStorage();
  container = started.container;
  storage = new S3FileStorage(started.options);
  test = await startApp({ fakes: storedIn(started.options) });
  mia = await test.people.member("member");
}, 120_000);
afterAll(async () => {
  await test.app.close();
  await container.stop();
});

const ask = (who: Member, sizeBytes: number, contentType = "application/pdf") =>
  who.post("/v1/file-uploads", { name: "large.pdf", contentType, sizeBytes });
const start = async (who: Member, sizeBytes: number) =>
  (await ask(who, sizeBytes).expect(201)).body as Started;
const put = async (url: string, body: Buffer, type = "application/pdf") =>
  fetch(url, {
    method: "PUT",
    headers: { "Content-Type": type },
    body: new Uint8Array(body),
  });
const complete = (who: Member, { file }: Started) =>
  who.post(`/v1/files/${file.id}/complete`);
/** How often the check of the only file of the organization couldn't run. */
const attemptsOf = async ({ organizationId }: Member) => {
  const [row] = await asOwner<{ check_attempts: number }>(
    organizationId,
    "select check_attempts from chat.files",
  );
  return row?.check_attempts;
};

describe("a large file", () => {
  it("goes to the storage, is copied to where no link leads, and is checked there", async () => {
    const tom = await test.people.member("member");
    const content = pdf();
    const started = await start(tom, content.length);
    expect(started.file.status).toBe("PENDING");
    const [arriving] = await keysOf(tom);
    expect(arriving).toMatch(
      new RegExp(`^incoming/organizations/${tom.organizationId}/`),
    );
    expect((await put(started.uploadUrl, content)).status).toBe(200);

    await complete(tom, started).expect(204);
    await complete(tom, started).expect(204);

    const file = await checked(tom, started.file.id);
    expect(file).toMatchObject({ status: "READY", sizeBytes: content.length });
    const [kept] = await keysOf(tom);
    expect(kept).toMatch(new RegExp(`^${folderOf(tom.organizationId)}`));
    // Whoever still has the link can only write to where nobody reads.
    await put(started.uploadUrl, pdf());
    const answer = await fetch(file.downloadUrl ?? "");
    expect(Buffer.from(await answer.arrayBuffer())).toEqual(content);
  });

  it("has to be what was announced, in type and size", async () => {
    const { uploadUrl } = await start(mia, 20);

    const wrongType = await put(uploadUrl, Buffer.alloc(20), "text/html");
    const tooLarge = await put(uploadUrl, Buffer.alloc(21));

    expect([wrongType.status, tooLarge.status]).toEqual([403, 403]);
  });

  it.each([
    ["nothing came", undefined, "MISSING"],
    ["it is a page", Buffer.from("<!doctype html>"), "WRONG_TYPE"],
  ])("is refused when %s", async (_, content, rejectReason) => {
    const started = await start(mia, content?.length ?? 10);
    if (content !== undefined) await put(started.uploadUrl, content);

    await complete(mia, started).expect(204);

    expect(await checked(mia, started.file.id)).toMatchObject({
      status: "REJECTED",
      rejectReason,
    });
  });

  it("is refused before there is a link, when it can't be taken", async () => {
    const answers = [
      await ask(mia, 101 * 1024 * 1024),
      await ask(mia, 10, "text/html"),
      // A photo comes through the app, which saves it again.
      await ask(mia, 10, "image/jpeg"),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "422 FILE_TOO_LARGE",
      "422 FILE_TYPE_NOT_SUPPORTED",
      "422 FILE_TYPE_NOT_SUPPORTED",
    ]);
  });

  it("is one of at most 20 that wait", async () => {
    const tom = await test.people.member("member");
    for (let count = 0; count < 20; count += 1)
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await start(tom, 10);

    expect(outcomeOf(await ask(tom, 10))).toBe(
      "422 FILE_PENDING_LIMIT_REACHED",
    );
  });
});

it("waits while the scanner is away, and is checked when it is back", async () => {
  const tom = await test.people.member("member");
  const scan = vi
    .spyOn(test.app.get(FileScanner), "scan")
    .mockRejectedValue(new Error("ClamAV doesn't answer"));
  const content = pdf();
  const started = await start(tom, content.length);
  await put(started.uploadUrl, content);
  await complete(tom, started).expect(204);
  await vi.waitFor(async () => {
    expect(await attemptsOf(tom)).toBe(1);
  }, 12_000);
  scan.mockRestore();

  // Not before its time.
  await test.app.get(CheckFiles).run(tom.organizationId);
  expect((await shown(tom, started.file.id)).status).toBe("PENDING");
  await asOwner(tom.organizationId, "update chat.files set check_at = now()");
  await test.app.get(CheckFiles).run(tom.organizationId);

  expect((await shown(tom, started.file.id)).status).toBe("READY");
});

it("is deleted after a day when nothing uses it, with its content", async () => {
  const tom = await test.people.member("member");
  const old = [await sentPhoto(tom), (await start(tom, 10)).file.id];
  const keys = await keysOf(tom);
  await asOwner(
    tom.organizationId,
    `update chat.files set created_at = now() - interval '25 hours',
       unused_since_at = unused_since_at - interval '25 hours'`,
  );
  const fresh = await sentPhoto(tom);

  await test.app.get(CleanUp).run();

  for (const id of old)
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    await tom.get(`/v1/files/${id}`).expect(404);
  await shown(tom, fresh);
  expect(keys).not.toEqual([]);
  await vi.waitFor(async () => {
    for (const key of keys)
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await expect(storage.get(key)).rejects.toThrow();
  }, 12_000);
});

it("is gone with its organization, also what no row knows", async () => {
  const tom = await test.people.member("member");
  await sentPhoto(tom);
  const other = `${folderOf(tom.organizationId)}ab/${randomUUID()}`;
  await storage.put(other, Buffer.from("x"), "text/plain");
  const before = [...(await keysOf(tom)), other];
  const kept = await sentPhoto(mia);
  const erasure = test.app.get(FileErasure);

  // oxlint-disable-next-line no-await-in-loop -- step after step, as the job does it
  while ((await erasure.step(tom.organizationId)) > 0);

  expect(before).toHaveLength(4);
  for (const key of before)
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    await expect(storage.get(key)).rejects.toThrow();
  const { viewUrl = "" } = await shown(mia, kept);
  expect((await fetch(viewUrl)).status).toBe(200);
});
