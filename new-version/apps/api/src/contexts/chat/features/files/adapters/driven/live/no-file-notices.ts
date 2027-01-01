import { Injectable } from "@nestjs/common";
import { FileNotices } from "../../../application/ports/file-notices.js";

/** There is no live connection yet, so apps ask with `getFile`. README.md, "Still missing", has what takes this place. */
@Injectable()
export class NoFileNotices extends FileNotices {
  checked(): Promise<void> {
    return Promise.resolve();
  }
}
