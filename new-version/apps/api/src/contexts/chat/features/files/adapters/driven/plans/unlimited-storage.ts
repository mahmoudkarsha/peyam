import { Injectable } from "@nestjs/common";
import { StorageLimits } from "../../../application/ports/storage-limits.js";

/** There are no plans yet, so there is no limit. The feature for plans takes this place: README.md, "Still missing". */
@Injectable()
export class UnlimitedStorage extends StorageLimits {
  of(): Promise<number | undefined> {
    return Promise.resolve(undefined);
  }
}
