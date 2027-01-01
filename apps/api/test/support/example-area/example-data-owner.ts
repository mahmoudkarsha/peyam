import { Injectable, type OnModuleInit } from "@nestjs/common";
import { DataOwners, ownerOfTables } from "@/contexts/organizations/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";

/** Says how the notes of a deleted organization are removed (TENANT-07b). */
@Injectable()
export class ExampleDataOwner implements OnModuleInit {
  constructor(
    private readonly owners: DataOwners,
    private readonly uow: UnitOfWork,
  ) {}

  onModuleInit(): void {
    this.owners.add(
      ownerOfTables(this.uow, { name: "example", tables: ["example.notes"] }),
    );
  }
}
