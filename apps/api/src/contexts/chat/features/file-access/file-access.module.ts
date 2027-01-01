import { Module } from "@nestjs/common";
import { FilesModule } from "../files/index.js";
import { DbSentFiles } from "./adapters/driven/persistence/db-sent-files.js";
import { ChatFileReader } from "./application/chat-file-reader.js";
import { SentFiles } from "./application/ports/sent-files.js";

/** Binds the port to its adapter. Nobody imports its class: it answers the files when the app starts. */
@Module({
  imports: [FilesModule],
  providers: [ChatFileReader, { provide: SentFiles, useClass: DbSentFiles }],
})
export class FileAccessModule {}
