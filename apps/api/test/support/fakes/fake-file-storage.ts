import { Readable } from "node:stream";
import { FileStorage } from "@/shared/file-storage/file-storage.js";

/** Keeps files in memory, for tests that aren't about the storage. Its links lead nowhere. */
export class FakeFileStorage extends FileStorage {
  readonly files = new Map<string, Buffer>();

  put(key: string, body: Buffer): Promise<void> {
    this.files.set(key, body);
    return Promise.resolve();
  }

  get(key: string): Promise<Readable> {
    const body = this.files.get(key);
    return body === undefined
      ? Promise.reject(new Error("There is no such file"))
      : Promise.resolve(Readable.from([body]));
  }

  delete(key: string): Promise<void> {
    this.files.delete(key);
    return Promise.resolve();
  }

  deleteFolder(folder: string, limit: number): Promise<number> {
    const keys = [...this.files.keys()]
      .filter((key) => key.startsWith(folder))
      .slice(0, limit);
    for (const key of keys) this.files.delete(key);
    return Promise.resolve(keys.length);
  }

  downloadUrl(key: string): Promise<string> {
    return Promise.resolve(`http://storage.test/${key}?as=attachment`);
  }

  viewUrl(key: string): Promise<string> {
    return Promise.resolve(`http://storage.test/${key}?as=inline`);
  }
}
