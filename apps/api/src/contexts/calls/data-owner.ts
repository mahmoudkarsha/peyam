import { Injectable, type OnModuleInit } from "@nestjs/common";
import { DataOwners, ownerOfTables } from "@/contexts/organizations/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { RecordingKeeper } from "./features/recordings/index.js";

/** Removes what this area keeps of a deleted organization: the recordings with their files, and then the rest. */
@Injectable()
export class CallsDataOwner implements OnModuleInit {
  constructor(
    private readonly owners: DataOwners,
    private readonly keeper: RecordingKeeper,
    private readonly uow: UnitOfWork,
  ) {}

  onModuleInit(): void {
    this.owners.add({
      name: "recordings",
      purge: async (organizationId) => this.keeper.purge(organizationId),
    });
    this.owners.add(
      ownerOfTables(this.uow, {
        name: "calls",
        tables: [
          "calls.recording_accesses",
          "calls.media_server_events",
          "calls.call_participants",
          "calls.calls",
        ],
      }),
    );
  }
}
