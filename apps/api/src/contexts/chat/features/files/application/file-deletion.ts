import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { FileAccess } from "./file-access.js";
import { FileRemoval } from "./file-removal.js";
import type { FilePerson } from "./upload.js";

/** Deletes a file that wasn't sent (rule 14). */
@Injectable()
export class FileDeletion {
  constructor(
    private readonly access: FileAccess,
    private readonly removal: FileRemoval,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * @throws FileNotFoundError when the person has no such file.
   * @throws FileInUseError when a message, a person or a group uses it.
   */
  async delete(person: FilePerson, id: string): Promise<void> {
    await this.uow.runFor(person.organizationId, async () => {
      const file = await this.access.holdOwn(person, id);
      file.assertUnused();
      await this.removal.remove(person.organizationId, [id]);
    });
  }
}
