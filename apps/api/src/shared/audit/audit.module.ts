import { Global, Module } from "@nestjs/common";
import { AuditLog } from "./audit-log.js";
import { DbAuditLog } from "./db-audit-log.js";

/** Lets every feature write down what it changed. */
@Global()
@Module({
  providers: [{ provide: AuditLog, useClass: DbAuditLog }],
  exports: [AuditLog],
})
export class AuditModule {}
