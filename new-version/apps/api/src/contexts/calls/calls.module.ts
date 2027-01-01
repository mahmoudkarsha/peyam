import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { CallsDataOwner } from "./data-owner.js";
import { CallsModule } from "./features/calls/index.js";
import { RecordingsModule } from "./features/recordings/index.js";

/** Calls and their recordings. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [OrganizationsAreaModule, CallsModule, RecordingsModule],
  providers: [CallsDataOwner],
  exports: [RecordingsModule],
})
export class CallsAreaModule {}
