import { Module } from "@nestjs/common";
import { FilesModule } from "./features/files/index.js";

/** What people of an organization write and show to each other. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [FilesModule],
  exports: [FilesModule],
})
export class ChatAreaModule {}
