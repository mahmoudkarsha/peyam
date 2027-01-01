import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Message } from "@/shared/messaging/message.js";
import { organizationOf } from "../../../../../shared/organization-of.js";
import type { CallOf } from "../../../application/call-changes.js";
import { CallClock } from "../../../application/call-clock.service.js";
import {
  CallJob,
  type PersonData,
  type WatchData,
} from "../../../application/call-jobs.js";
import { CallWatch } from "../../../application/call-watch.service.js";

/** The jobs of calls. None has a transaction open: they tell clients what they did, and ask the media server. Each can come twice. */
@Injectable()
export class CallConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly clock: CallClock,
    private readonly watch: CallWatch,
  ) {}

  onModuleInit(): void {
    const { clock, watch } = this;
    this.on(CallJob.DROP, async (of) => clock.drop(of));
    this.on(CallJob.STOP_RINGING, async (of) => clock.stopRinging(of));
    this.on(CallJob.END_LONG, async (of) => clock.endLong(of));
    this.on(CallJob.TELL_PEOPLE, async (of) => clock.tellPeople(of));
    this.on(CallJob.WRITE_MESSAGE, async (of) => clock.writeMessage(of));
    this.on(CallJob.CLOSE, async (of) => clock.close(of));
    this.on(CallJob.TAKE_OUT, async (of, data) =>
      clock.takeOut(of, (data as PersonData).userId),
    );
    this.on(CallJob.STOP_SCREEN, async (of, data) =>
      clock.stopScreen(of, (data as PersonData).userId),
    );
    this.on(CallJob.WATCH, async (of, data) =>
      watch.round(of, (data as WatchData).round),
    );
  }

  private on(
    name: string,
    work: (of: CallOf, data: unknown) => Promise<void>,
  ): void {
    this.jobs.receiveLong(name, async (message: Message) =>
      work(
        { organizationId: organizationOf(message), callId: message.subject },
        message.data,
      ),
    );
  }
}
