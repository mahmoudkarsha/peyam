import { Injectable } from "@nestjs/common";
import { FileNotFoundError } from "../domain/file.errors.js";
import type { StoredFile } from "../domain/file.js";
import { FileAudience } from "./file-audience.js";
import { FileRepository } from "./ports/file.repository.js";
import type { FilePerson } from "./upload.js";

/** Who may see which file (rules 9 to 11). Every call is inside `runFor(organizationId, …)`. */
@Injectable()
export class FileAccess {
  constructor(
    private readonly files: FileRepository,
    private readonly audience: FileAudience,
  ) {}

  /** @throws FileNotFoundError when there is none, and when the person may not see it: both look the same. */
  async findVisible(person: FilePerson, id: string): Promise<StoredFile> {
    const file = await this.files.find(id);
    if (file === undefined) throw new FileNotFoundError(id);
    if (!(await this.sees(person, file))) throw new FileNotFoundError(id, true);
    return file;
  }

  /**
   * The person's own, which nobody else changes until the transaction ends.
   *
   * @throws FileNotFoundError when there is none, and when it is somebody else's.
   */
  async holdOwn({ userId }: FilePerson, id: string): Promise<StoredFile> {
    const file = await this.files.findAndHold(id);
    if (file === undefined) throw new FileNotFoundError(id);
    if (!file.isOf(userId)) throw new FileNotFoundError(id, true);
    return file;
  }

  private async sees(person: FilePerson, file: StoredFile): Promise<boolean> {
    if (file.isOf(person.userId)) return true;
    if (!file.isUsed) return false;
    // The picture of a person is for everybody in the organization.
    return (
      file.state.purpose === "MEMBER_PICTURE" ||
      this.audience.maySee(person, file.id)
    );
  }
}
