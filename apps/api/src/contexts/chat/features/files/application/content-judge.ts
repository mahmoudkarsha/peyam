import { Transform, type Readable } from "node:stream";
import { Injectable, Logger } from "@nestjs/common";
import { FileScanner } from "@/shared/file-storage/check/file-scanner.js";
import { DirectUploads } from "@/shared/file-storage/direct-uploads.js";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { isPhoto, isSameKind } from "../domain/file-type.js";
import type { RejectReason, StoredFile } from "../domain/file.js";
import { typeOfStream } from "./content-type.js";

/** What a check found: what it is, or why it was refused. */
export type Verdict =
  { readonly reason: RejectReason } | { readonly contentType: string };

/** Looks at a content that arrived: whether it is there, what it is, and whether the scanner finds something. */
@Injectable()
export class ContentJudge {
  private readonly logger = new Logger(ContentJudge.name);

  constructor(
    private readonly uploads: DirectUploads,
    private readonly storage: FileStorage,
    private readonly scanner: FileScanner,
  ) {}

  /** @throws Error when the storage or the scanner is away: then nothing is known. */
  async judge(file: StoredFile): Promise<Verdict> {
    const { contentType, uploadKey } = file.state;
    // What came through the app was looked at there.
    if (uploadKey === undefined) return this.scan(file, contentType);
    if (!(await this.uploads.accept(uploadKey, file.keyOf())))
      return { reason: "MISSING" };
    const found = await typeOfStream(
      async () => this.storage.get(file.keyOf()),
      file.state.name,
    );
    // A photo has to be saved again, and comes through the app for that (DEP-FILE-16d).
    const isWrong =
      found === undefined || isPhoto(found) || !isSameKind(contentType, found);
    return isWrong ? { reason: "WRONG_TYPE" } : this.scan(file, found);
  }

  private async scan(file: StoredFile, contentType: string): Promise<Verdict> {
    const { organizationId, uploadedBy, sizeBytes } = file.state;
    const counted = counting(await this.storage.get(file.keyOf()));
    const result = await this.scanner.scan(counted.body);
    if (!result.isClean) {
      // Without the name of the file: it can have personal data in it (DEP-SCAN-04b).
      this.logger.warn(
        {
          fileId: file.id,
          organizationId,
          userId: uploadedBy,
          virus: result.virus,
        },
        "file rejected",
      );
      return { reason: "VIRUS" };
    }
    // The link takes only what was announced, and the room was taken for that.
    return counted.size() === sizeBytes
      ? { contentType }
      : { reason: "UNREADABLE" };
  }
}

/** The same content, and how much of it was read. */
function counting(content: Readable): {
  readonly body: Readable;
  readonly size: () => number;
} {
  let size = 0;
  const body = new Transform({
    transform(part: Buffer, _, done) {
      size += part.length;
      done(null, part);
    },
  });
  // An end in the middle is an error of what reads it, and not a short file.
  content.on("error", (error) => body.destroy(error));
  body.on("close", () => content.destroy());
  return { body: content.pipe(body), size: () => size };
}
