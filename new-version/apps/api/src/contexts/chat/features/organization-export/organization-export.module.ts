import { Module } from "@nestjs/common";
import { AuthenticationAreaModule } from "@/contexts/authentication/index.js";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ExportModule } from "../export/index.js";
import { AreaExportRights } from "./adapters/driven/authentication/area-export-rights.js";
import { AreaExportedOrganization } from "./adapters/driven/organizations/area-exported-organization.js";
import { OrganizationExportController } from "./adapters/driving/web/organization-export.controller.js";
import { OrganizationExport } from "./application/organization-export.service.js";
import { ExportRights } from "./application/ports/export-rights.js";
import { ExportedOrganization } from "./application/ports/exported-organization.js";

/** Binds the ports of the export to their adapters. */
@Module({
  imports: [AuthenticationAreaModule, OrganizationsAreaModule, ExportModule],
  controllers: [OrganizationExportController],
  providers: [
    OrganizationExport,
    { provide: ExportedOrganization, useClass: AreaExportedOrganization },
    { provide: ExportRights, useClass: AreaExportRights },
  ],
})
export class OrganizationExportModule {}
