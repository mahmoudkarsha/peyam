import { Module } from "@nestjs/common";
import { ConversationsModule } from "../conversations/index.js";
import { DbPastCalls } from "./adapters/driven/persistence/db-past-calls.js";
import { PastCallController } from "./adapters/driving/web/past-call.controller.js";
import { PastCallService } from "./application/past-call.service.js";
import { PastCalls } from "./application/ports/past-calls.repository.js";

/** Binds the port of the past calls to its adapter. */
@Module({
  imports: [ConversationsModule],
  controllers: [PastCallController],
  providers: [PastCallService, { provide: PastCalls, useClass: DbPastCalls }],
})
export class PastCallsModule {}
