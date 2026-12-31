import { copyFile, mkdir, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { assertShown } from "../content-disposition.js";
import { PublicFiles } from "../public-files.js";
import type { FilesFolder } from "./files-folder.js";

/**
 * Public copies for `STORAGE=disk`. The app serves them at `GET /v1/public-files/{key}`, with the type from the
 * file's row and the header `Cache-Control` from `PUBLIC_CACHE`.
 */
export class DiskPublicFiles extends PublicFiles {
  private readonly folder: FilesFolder;
  private readonly endpoint: string;

  /** @param endpoint `https://api.example.com/v1/public-files` */
  constructor(folder: FilesFolder, endpoint: string) {
    super();
    this.folder = folder;
    this.endpoint = endpoint;
  }

  async publish(key: string, contentType: string): Promise<void> {
    assertShown(contentType);
    const target = this.folder.publicPathOf(key);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(this.folder.pathOf(key), target);
  }

  async unpublish(key: string): Promise<void> {
    await rm(this.folder.publicPathOf(key), { force: true });
  }

  url(key: string): string {
    return `${this.endpoint}/${key}`;
  }
}
