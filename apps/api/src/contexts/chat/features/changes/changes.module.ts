import { Module } from "@nestjs/common";
import { ChatSharedModule } from "../../shared/chat-shared.module.js";
import { ConversationsModule } from "../conversations/index.js";
import { DbChangeRepository } from "./adapters/driven/persistence/db-change.repository.js";
import { ChangeController } from "./adapters/driving/web/change.controller.js";
import { ChangeService } from "./application/change.service.js";
import { ChangeRepository } from "./application/ports/change.repository.js";

/** Binds the port of the changes to its adapter. */
@Module({
  imports: [ChatSharedModule, ConversationsModule],
  controllers: [ChangeController],
  providers: [
    ChangeService,
    { provide: ChangeRepository, useClass: DbChangeRepository },
  ],
})
export class ChangesModule {}
