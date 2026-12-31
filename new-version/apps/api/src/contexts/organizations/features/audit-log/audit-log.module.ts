import { Module } from "@nestjs/common";
import { DbAuditLogReader } from "./adapters/driven/persistence/db-audit-log.reader.js";
import { AuditLogController } from "./adapters/driving/web/audit-log.controller.js";
import { AuditLogQueries } from "./application/audit-log-queries.service.js";
import { AuditLogReader } from "./application/ports/audit-log.reader.js";

/** Binds every port of the audit log to its adapter (DES-HEX-02c). */
@Module({
  controllers: [AuditLogController],
  providers: [
    AuditLogQueries,
    { provide: AuditLogReader, useClass: DbAuditLogReader },
  ],
  exports: [AuditLogQueries],
})
export class AuditLogModule {}
