import { Module } from "@nestjs/common";
import { DbSentFiles } from "./adapters/driven/persistence/db-sent-files.js";
import { FileAccess } from "./application/file-access.js";
import { SentFiles } from "./application/ports/sent-files.js";

/** Binds the port to its adapter. It asks no other feature, so that the files can ask it and be asked by the messages. */
@Module({
  providers: [FileAccess, { provide: SentFiles, useClass: DbSentFiles }],
  exports: [FileAccess],
})
export class FileAccessModule {}
