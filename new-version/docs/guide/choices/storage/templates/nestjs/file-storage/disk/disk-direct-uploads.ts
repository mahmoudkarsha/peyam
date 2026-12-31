import { constants } from "node:fs";
import { copyFile, mkdir, readdir, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Readable } from "node:stream";
import { type AnnouncedFile, DirectUploads } from "../direct-uploads.js";
import { INCOMING, isUploadKey } from "../file-key.js";
import type { FilesFolder } from "./files-folder.js";
import type { SignedLinks } from "./signed-links.js";

/**
 * Large uploads for `STORAGE=disk`. There is no storage server to send them to, so the app takes them itself, but
 * straight to the disk: never a whole file in memory. Feature code is the same as with S3.
 */
export class DiskDirectUploads extends DirectUploads {
  private readonly root: string;
  private readonly folder: FilesFolder;
  private readonly links: SignedLinks;

  constructor(root: string, folder: FilesFolder, links: SignedLinks) {
    super();
    this.root = root;
    this.folder = folder;
    this.links = links;
  }

  async uploadUrl(uploadKey: string, { contentType, sizeBytes }: AnnouncedFile): Promise<string> {
    return this.links.create("PUT", uploadKey, { type: contentType, size: String(sizeBytes) });
  }

  /**
   * What the upload endpoint does with the body of a request whose link is valid.
   *
   * @throws Error when the body is not exactly as long as the link says. Nothing is kept then.
   */
  async receive(uploadKey: string, body: Readable, sizeBytes: number): Promise<void> {
    if (!isUploadKey(uploadKey)) throw new Error("not an upload key");
    await this.folder.write(uploadKey, exactly(sizeBytes, body));
  }

  async accept(uploadKey: string, fileKey: string): Promise<boolean> {
    const target = this.folder.pathOf(fileKey);
    await mkdir(dirname(target), { recursive: true });
    try {
      await copyFile(this.folder.pathOf(uploadKey), target, constants.COPYFILE_FICLONE);
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw error;
    }
  }

  async delete(uploadKey: string): Promise<void> {
    await rm(this.folder.pathOf(uploadKey), { force: true });
  }

  async deleteBefore(time: Date): Promise<number> {
    const folder = join(this.root, INCOMING);
    const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => []);
    let deleted = 0;
    for (const entry of entries.filter((each) => each.isFile())) {
      const path = join(entry.parentPath, entry.name);
      if ((await stat(path)).mtime >= time) continue;
      await rm(path, { force: true });
      deleted += 1;
    }
    return deleted;
  }
}

/** Passes a body on, and fails when it is longer or shorter than this. */
async function* exactly(sizeBytes: number, body: Readable): AsyncIterable<Buffer> {
  let received = 0;
  for await (const part of body as AsyncIterable<Buffer>) {
    received += part.length;
    if (received > sizeBytes) throw new Error("the upload is longer than announced");
    yield part;
  }
  if (received < sizeBytes) throw new Error("the upload is shorter than announced");
}
