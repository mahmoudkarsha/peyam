import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ExportModule } from "../export/index.js";
import { AreaExportedOrganization } from "./adapters/driven/organizations/area-exported-organization.js";
import { OrganizationExportController } from "./adapters/driving/web/organization-export.controller.js";
import { OrganizationExport } from "./application/organization-export.service.js";
import { ExportedOrganization } from "./application/ports/exported-organization.js";

/** Binds the port of the export to its adapter. */
@Module({
  imports: [OrganizationsAreaModule, ExportModule],
  controllers: [OrganizationExportController],
  providers: [
    OrganizationExport,
    { provide: ExportedOrganization, useClass: AreaExportedOrganization },
  ],
})
export class OrganizationExportModule {}
