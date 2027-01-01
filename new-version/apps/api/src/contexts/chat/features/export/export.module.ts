import { Module } from "@nestjs/common";
import { ConversationsModule } from "../conversations/index.js";
import { DbExportedRows } from "./adapters/driven/persistence/db-exported-rows.js";
import { ChatExport } from "./application/chat-export.js";
import { ExportedRows } from "./application/ports/exported-rows.js";

/** Binds the port of the export to its adapter. */
@Module({
  imports: [ConversationsModule],
  providers: [ChatExport, { provide: ExportedRows, useClass: DbExportedRows }],
  exports: [ChatExport],
})
export class ExportModule {}
