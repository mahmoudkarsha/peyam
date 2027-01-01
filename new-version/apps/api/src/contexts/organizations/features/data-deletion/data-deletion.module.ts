import { Module, type OnModuleInit } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { DataOwners, ownerOfTables } from "../../shared/data-owners.js";
import { OrganizationStandingModule } from "../organization-standing/index.js";
import { DbDeletionRepository } from "./adapters/driven/persistence/db-deletion.repository.js";
import { DbOrganizationRecords } from "./adapters/driven/persistence/db-organization-records.js";
import { DeletionSchedules } from "./adapters/driving/schedules/deletion-schedules.js";
import { OrganizationController } from "./adapters/driving/web/organization.controller.js";
import { DeleteOrganization } from "./application/delete-organization.js";
import { DeletionRequests } from "./application/deletion-requests.js";
import { DeletionRepository } from "./application/ports/deletion.repository.js";
import { OrganizationRecords } from "./application/ports/organization-records.js";
import { PurgeDeletedData } from "./application/purge-deleted-data.js";
import { RemoveOrganizations } from "./application/remove-organizations.js";

/** Binds every port to its adapter (DES-HEX-02c), and adds what this area itself keeps. */
@Module({
  imports: [OrganizationStandingModule],
  controllers: [OrganizationController],
  providers: [
    DataOwners,
    DeletionRequests,
    DeleteOrganization,
    RemoveOrganizations,
    PurgeDeletedData,
    DeletionSchedules,
    { provide: DeletionRepository, useClass: DbDeletionRepository },
    { provide: OrganizationRecords, useClass: DbOrganizationRecords },
  ],
  exports: [DataOwners],
})
export class DataDeletionModule implements OnModuleInit {
  constructor(
    private readonly owners: DataOwners,
    private readonly uow: UnitOfWork,
  ) {}

  onModuleInit(): void {
    this.owners.add(
      ownerOfTables(this.uow, {
        name: "organizations",
        tables: [
          "organizations.contacts",
          "organizations.member_profiles",
          "organizations.organization_settings",
          "organizations.organization_standings",
        ],
      }),
    );
  }
}
