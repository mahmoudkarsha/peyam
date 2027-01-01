import { randomUUID } from "node:crypto";
import sharp from "sharp";
import type { StartedTestContainer } from "testcontainers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  checked,
  EICAR,
  keysOf,
  lifetimeOf,
  pdf,
  photo,
  send,
  sent,
  shown,
  sound,
  storedIn,
} from "../../../support/chat/files.js";
import { asOwner } from "../../../support/databases.js";
import { logged } from "../../../support/logged.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";
import { startStorage } from "../../../support/storage-container.js";

const MIB = 1024 * 1024;

let container: StartedTestContainer;
let test: TestApp;
let mia: Member;
beforeAll(async () => {
  const storage = await startStorage();
  container = storage.container;
  test = await startApp({ fakes: storedIn(storage.options) });
  mia = await test.people.member("member");
}, 120_000);
afterAll(async () => {
  await test.app.close();
  await container.stop();
});

describe("a photo", () => {
  it("is ready at once, and has nothing hidden in it any more", async () => {
    const original = await photo();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const file = await sent(mia, original, { name: "dîmen.jpg" });

    expect(file).toMatchObject({
      name: "dîmen.jpg",
      contentType: "image/webp",
      status: "READY",
    });
    const { viewUrl = "", downloadUrl = "" } = await shown(mia, file.id);
    const answer = await fetch(viewUrl);
    const content = Buffer.from(await answer.arrayBuffer());
    expect(content).toHaveLength(file.sizeBytes);
    expect((await sharp(content).metadata()).exif).toBeUndefined();
    expect(answer.headers.get("content-type")).toBe("image/webp");
    expect(answer.headers.get("content-disposition")).toMatch(/^inline/);
    const saved = (await fetch(downloadUrl)).headers;
    expect(saved.get("content-disposition")).toBe(
      "attachment; filename*=UTF-8''d%C3%AEmen.jpg.webp",
    );
  });

  it("has three sizes at an address that stays", async () => {
    const { id } = await sent(mia, await photo(), { name: "a.jpg" });

    const answer = await mia.get(`/v1/files/${id}/content?size=SMALL`);

    expect(answer.status).toBe(302);
    expect(answer.get("Cache-Control")).toBe("private, max-age=45");
    const small = await fetch(answer.get("Location") ?? "");
    const { width } = await sharp(await small.arrayBuffer()).metadata();
    expect(width).toBe(320);
    await mia.get(`/v1/files/${id}/content?size=HUGE`).expect(400);
  });

  it("with too many pixels is refused, however small the file is", async () => {
    const huge = await sharp({
      create: { width: 10_000, height: 5001, channels: 3, background: "#000" },
    })
      .png()
      .toBuffer();

    const answer = await send(mia, huge, { name: "a.png" });

    expect(outcomeOf(answer)).toBe("422 FILE_TOO_LARGE");
  });
});

describe("everything else", () => {
  it("waits for its check, and its content decides what it is", async () => {
    const content = pdf();
    const { id, status } = await sent(mia, content, { name: "page.html" });
    expect(status).toBe("PENDING");

    const file = await checked(mia, id);

    expect(file).toMatchObject({
      status: "READY",
      contentType: "application/pdf",
      sizeBytes: content.length,
    });
    const answer = await fetch(file.downloadUrl ?? "");
    expect(answer.headers.get("content-type")).toBe("application/pdf");
    expect(answer.headers.get("content-disposition")).toMatch(
      /^attachment; .*page\.html\.pdf$/,
    );
    expect(Buffer.from(await answer.arrayBuffer())).toEqual(content);
  });

  it("is refused and deleted when it has a virus", async () => {
    const tom = await test.people.member("member");
    const { id } = await sent(tom, EICAR, { name: "letter.txt" });

    const file = await checked(tom, id);

    expect(file).toMatchObject({ status: "REJECTED", rejectReason: "VIRUS" });
    expect(file).not.toHaveProperty("downloadUrl");
    expect(await keysOf(tom)).toEqual([]);
    const answer = await tom.get(`/v1/files/${id}/content`);
    expect(outcomeOf(answer)).toBe("409 FILE_NOT_READY");
  });

  it("has links that end soon, and only a player's works for longer", async () => {
    const image = await photo();
    const [picture, heard] = await Promise.all([
      sent(mia, image, { name: "a.jpg" }),
      sent(mia, sound(), { name: "a.wav" }),
    ]);
    const contentOf = async (id: string) =>
      (await mia.get(`/v1/files/${id}/content`).expect(302)).get("Location");
    await checked(mia, heard.id);

    const { downloadUrl, viewUrl } = await shown(mia, picture.id);

    expect(lifetimeOf(downloadUrl)).toBe(60);
    expect(lifetimeOf(viewUrl)).toBe(60);
    expect(lifetimeOf(await contentOf(picture.id))).toBe(60);
    expect(lifetimeOf((await shown(mia, heard.id)).downloadUrl)).toBe(60);
    expect(lifetimeOf(await contentOf(heard.id))).toBe(300);
  });

  it("can be downloaded, and not shown, when it is a text", async () => {
    const text = Buffer.from("A letter with <script>alert(1)</script>");
    const { id } = await sent(mia, text, { name: "a.txt" });

    const file = await checked(mia, id);

    expect(file).not.toHaveProperty("viewUrl");
    const answer = await mia.get(`/v1/files/${id}/content`);
    expect(outcomeOf(answer)).toBe("422 FILE_NOT_VIEWABLE");
  });

  it.each([
    ["a page", "<!doctype html><script>", "a.pdf"],
    ["a drawing", "<svg xmlns='http://www.w3.org/2000/svg'/>", "a.svg"],
    ["a program", "MZ\0\u0001", "a.txt"],
  ])("is refused when it is %s", async (_, content, name) => {
    const answer = await send(mia, Buffer.from(content), { name });

    expect(outcomeOf(answer)).toBe("422 FILE_TYPE_NOT_SUPPORTED");
  });
});

describe("the largest size", () => {
  it("is allowed, and one byte more isn't", async () => {
    const all = Buffer.alloc(20 * MIB + 1, "a");

    const fits = await send(mia, all.subarray(1), { name: "a.txt" });
    const tooLarge = await send(mia, all, { name: "a.txt" });

    expect(fits.status).toBe(201);
    expect(outcomeOf(tooLarge)).toBe("422 FILE_TOO_LARGE");
  });

  it("is the one of the organization when that is less", async () => {
    const tom = await test.people.member("member");
    await asOwner(
      tom.organizationId,
      `insert into organizations.organization_settings (id, organization_id, max_upload_size_bytes)
       values (gen_random_uuid(), $1, $2)`,
      [tom.organizationId, MIB],
    );
    const all = Buffer.alloc(MIB + 1, "a");

    const fits = await send(tom, all.subarray(1), { name: "a.txt" });
    const tooLarge = await send(tom, all, { name: "a.txt" });

    expect(fits.status).toBe(201);
    expect(outcomeOf(tooLarge)).toBe("422 FILE_TOO_LARGE");
  });
});

describe("a request", () => {
  it("that is repeated makes nothing twice", async () => {
    const key = randomUUID();
    const first = await sent(mia, pdf(), { key });

    const again = await sent(mia, pdf(), { key });

    expect(again.id).toBe(first.id);
    const other = await test.people.member("member", mia);
    expect((await sent(other, pdf(), { key })).id).not.toBe(first.id);
  });

  it("needs a file and what it is for, and nothing else", async () => {
    const start = () => mia.post("/v1/files");
    const wrong = [
      await start().field("purpose", "MESSAGE"),
      await start().attach("file", pdf(), "a.pdf"),
      await start().field("purpose", "RECORDING").attach("file", pdf(), "a"),
      await start().field("key", "mine").attach("file", pdf(), "a.pdf"),
      await start().field("purpose", "MESSAGE").attach("other", pdf(), "a"),
    ];

    expect(wrong.map(outcomeOf)).toEqual(
      wrong.map(() => "400 VALIDATION_FAILED"),
    );
  });

  it("leaves neither the name nor a link in the log", async () => {
    const lines = await logged(async () => {
      const { id } = await sent(mia, await photo(), { name: "secret-a.jpg" });
      await shown(mia, id);
      await mia.get(`/v1/files/${id}/content`).expect(302);
      const waits = await sent(mia, EICAR, { name: "secret-a.txt" });
      await checked(mia, waits.id);
      await mia
        .post("/v1/file-uploads", {
          name: "secret-a.pdf",
          contentType: "application/pdf",
          sizeBytes: 9,
        })
        .expect(201);
    });

    expect(lines).toContain("file rejected");
    expect(lines).not.toMatch(/secret-a|X-Amz|organizations\/[0-9a-f-]{36}\//);
  });
});
