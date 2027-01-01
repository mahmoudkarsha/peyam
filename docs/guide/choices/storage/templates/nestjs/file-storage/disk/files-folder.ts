import { mkdir, open, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { isFileKey, isUploadKey } from "../file-key.js";

/** The folder of the volume where all files are: `/data/files`. */
export class FilesFolder {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  /**
   * Where a file is.
   *
   * @throws Error when the key isn't one of ours, such as one with `../` in it.
   */
  pathOf(key: string): string {
    if (!isFileKey(key) && !isUploadKey(key)) throw new Error("not a file key");
    return join(this.root, key);
  }

  /** Where the public copy of a file is. */
  publicPathOf(key: string): string {
    if (!isFileKey(key)) throw new Error("not a file key");
    return join(this.root, "public", key);
  }

  /** Writes a file under another name first, so a crash or a backup never sees half of it. */
  async write(key: string, body: Buffer | AsyncIterable<Buffer>): Promise<void> {
    const path = this.pathOf(key);
    await mkdir(dirname(path), { recursive: true });
    const partial = `${path}.partial`;
    const file = await open(partial, "w", 0o600);
    try {
      await file.writeFile(body);
      await file.sync();
    } catch (error) {
      await rm(partial, { force: true });
      throw error;
    } finally {
      await file.close();
    }
    await rename(partial, path);
  }
}
