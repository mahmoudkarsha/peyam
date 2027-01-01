import type { MemberCaller } from "@/shared/authentication/caller.js";

/** Whether somebody may still have the export. An export can take long, and the guards asked only at its start. */
export abstract class ExportRights {
  /** False as soon as a new request of this login would be refused. Call it outside of a transaction. */
  abstract mayGoOn(caller: MemberCaller): Promise<boolean>;
}
