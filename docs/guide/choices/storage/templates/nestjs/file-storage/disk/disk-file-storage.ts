import { createReadStream } from "node:fs";
import { open, rm } from "node:fs/promises";
import type { Readable } from "node:stream";
import { assertShown, attachment, inline } from "../content-disposition.js";
import { FileStorage } from "../file-storage.js";
import type { FilesFolder } from "./files-folder.js";
import type { SignedLinks } from "./signed-links.js";

/**
 * Files in a folder (`STORAGE=disk`). Links are signed like S3's, and the app itself serves them: its endpoint
 * answers with `Content-Disposition` from `disposition` in the link, and with `Content-Type` from `type`.
 */
export class DiskFileStorage extends FileStorage {
  private readonly folder: FilesFolder;
  private readonly links: SignedLinks;

  constructor(folder: FilesFolder, links: SignedLinks) {
    super();
    this.folder = folder;
    this.links = links;
  }

  async put(key: string, body: Buffer): Promise<void> {
    await this.folder.write(key, body);
  }

  async get(key: string): Promise<Readable> {
    const file = await open(this.folder.pathOf(key), "r");
    return createReadStream("", { fd: file });
  }

  async delete(key: string): Promise<void> {
    await rm(this.folder.pathOf(key), { force: true });
  }

  async downloadUrl(key: string, fileName: string): Promise<string> {
    const settings = { disposition: attachment(fileName), type: "application/octet-stream" };
    return this.links.create("GET", key, settings);
  }

  async viewUrl(key: string, fileName: string, contentType: string): Promise<string> {
    assertShown(contentType);
    return this.links.create("GET", key, { disposition: inline(fileName), type: contentType });
  }
}
