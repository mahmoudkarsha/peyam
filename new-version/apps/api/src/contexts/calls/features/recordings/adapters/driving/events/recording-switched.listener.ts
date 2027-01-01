import { Injectable } from "@nestjs/common";
import { RecordingSwitched } from "@/contexts/organizations/index.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { RecordingNotices } from "../../../application/recording-notices.service.js";

/** Everybody is told when calls are recorded from now on, and when they no longer are. */
@Injectable()
export class RecordingSwitchedListener {
  constructor(private readonly notices: RecordingNotices) {}

  @ListensTo(RecordingSwitched)
  async handle({
    organizationId,
    recordingEnabled,
    changedAt,
  }: RecordingSwitched): Promise<void> {
    await this.notices.switched(organizationId, {
      recordingEnabled,
      changedAt,
    });
  }
}
