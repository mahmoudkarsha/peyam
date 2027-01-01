import { randomBytes } from "node:crypto";
import sharp from "sharp";
import type { Response } from "supertest";
import { expect, vi } from "vitest";
import type { FilePurpose } from "@/contexts/chat/features/files/domain/file.js";
import { DirectUploads } from "@/shared/file-storage/direct-uploads.js";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import type { S3Options } from "@/shared/file-storage/s3/client.js";
import { S3DirectUploads } from "@/shared/file-storage/s3/s3-direct-uploads.js";
import { S3FileStorage } from "@/shared/file-storage/s3/s3-file-storage.js";
import type { Fake } from "../app.js";
import { asOwner } from "../databases.js";
import type { Member } from "../people.js";

/** A small file that is a PDF by its first bytes. Each is another one. */
export const pdf = (): Buffer =>
  Buffer.from(`%PDF-1.7\n%${randomBytes(8).toString("hex")}`);

/** A photo of this size, with the name of a camera in it. */
export const photo = async (width = 900, height = 600): Promise<Buffer> =>
  sharp({ create: { width, height, channels: 3, background: "#258" } })
    .withExif({ IFD0: { Make: "A camera" } })
    .jpeg()
    .toBuffer();

/** A moment of silence, as a sound. */
export function sound(): Buffer {
  const samples = randomBytes(64);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  // PCM, one channel, 8 kHz, 8 bits
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24);
  header.writeUInt32LE(8000, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples.length, 40);
  return Buffer.concat([header, samples]);
}

/** For how many seconds a signed link works. */
export const lifetimeOf = (link = ""): number =>
  Number(new URL(link).searchParams.get("X-Amz-Expires"));

/** What every scanner takes for a virus, in two parts so that none takes this file for one. */
export const EICAR = Buffer.from(
  [
    "X5O!P%@AP[4\\PZX54(P^)7CC)7}$",
    "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
  ].join(""),
);

/** The app's files in a real storage. */
export const storedIn = (options: S3Options): Fake[] => [
  { of: FileStorage, value: new S3FileStorage(options) },
  { of: DirectUploads, value: new S3DirectUploads(options) },
];

/** What a test reads of a file in an answer. */
export interface ShownFile {
  readonly id: string;
  readonly name: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly status: string;
  readonly rejectReason?: string;
  readonly downloadUrl?: string;
  readonly viewUrl?: string;
}

/** What is sent with a file. */
export interface Sent {
  readonly name?: string;
  readonly purpose?: FilePurpose;
  readonly key?: string;
}

/** `createFile`. */
export async function send(
  who: Member,
  content: Buffer,
  { name = "a.pdf", purpose = "MESSAGE", key }: Sent = {},
): Promise<Response> {
  const request = who.post("/v1/files");
  if (key !== undefined) void request.set("Idempotency-Key", key);
  return request.field("purpose", purpose).attach("file", content, name);
}

/** The same, when it has to work. */
export async function sent(
  who: Member,
  content: Buffer,
  more?: Sent,
): Promise<ShownFile> {
  const answer = await send(who, content, more);
  expect(answer.body).toHaveProperty("id");
  expect(answer.status).toBe(201);
  return answer.body as ShownFile;
}

/** `getFile`, when it has to work. */
export const shown = async (who: Member, id: string): Promise<ShownFile> =>
  (await who.get(`/v1/files/${id}`).expect(200)).body as ShownFile;

/** Waits until the worker has looked at it. */
export async function checked(who: Member, id: string): Promise<ShownFile> {
  return vi.waitFor(
    async () => {
      const file = await shown(who, id);
      expect(file.status).not.toBe("PENDING");
      return file;
    },
    { timeout: 12_000, interval: 100 },
  );
}

/** A photo that was sent, and is `READY` at once. */
export const sentPhoto = async (
  who: Member,
  purpose: FilePurpose = "MESSAGE",
): Promise<string> =>
  (await sent(who, await photo(), { name: "a.jpg", purpose })).id;

/** Where the contents of the organization are, as its tables say. */
export async function keysOf({ organizationId }: Member): Promise<string[]> {
  const rows = await asOwner<{ key: string }>(
    organizationId,
    `select key from (select file_key as key from chat.files where organization_id = $1
       union all select upload_key from chat.files where organization_id = $1
       union all select file_key from chat.file_pictures where organization_id = $1) k where key is not null`,
    [organizationId],
  );
  return rows.map(({ key }) => key);
}
