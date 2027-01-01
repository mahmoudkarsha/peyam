import { Injectable, type OnModuleInit } from "@nestjs/common";
import { DataOwners } from "@/contexts/organizations/index.js";
import { FileErasure } from "../../../application/file-erasure.js";

/** Erases the files of a deleted organization, with their contents in the storage. */
@Injectable()
export class FilesDataOwner implements OnModuleInit {
  constructor(
    private readonly owners: DataOwners,
    private readonly erasure: FileErasure,
  ) {}

  onModuleInit(): void {
    this.owners.add({
      name: "chat.files",
      purge: async (organizationId) => ({
        removed: await this.erasure.step(organizationId),
        waiting: false,
      }),
    });
  }
}
