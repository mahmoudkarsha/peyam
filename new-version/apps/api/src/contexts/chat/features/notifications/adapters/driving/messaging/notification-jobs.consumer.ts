import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Message } from "@/shared/messaging/message.js";
import {
  CallNotifications,
  NOTIFY_OF_CALL,
  RING_PHONES,
  type RingJob,
  type StartedJob,
  STOP_RINGING,
  type StopJob,
} from "../../../application/call-notifications.js";
import {
  MessageNotifications,
  NOTIFY_OF_MESSAGE,
} from "../../../application/message-notifications.js";
import type { Part } from "../../../application/notice-jobs.js";
import {
  NOTIFY_OF_RECORDING,
  type RecordingJob,
  RecordingNotifications,
} from "../../../application/recording-notifications.js";

/**
 * Does the jobs of notifications. All wait for push services, so no transaction is open. One that comes twice sends twice, and the tag makes one
 * notification of both.
 */
@Injectable()
export class NotificationJobsConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly messages: MessageNotifications,
    private readonly calls: CallNotifications,
    private readonly recording: RecordingNotifications,
  ) {}

  onModuleInit(): void {
    this.jobs.receiveLong(NOTIFY_OF_MESSAGE, async (message) =>
      this.messages.send(
        organizationOf(message),
        message.subject,
        message.data as Part,
      ),
    );
    this.jobs.receiveLong(RING_PHONES, async (message) =>
      this.calls.sendRinging(
        organizationOf(message),
        message.subject,
        message.data as RingJob,
      ),
    );
    this.jobs.receiveLong(STOP_RINGING, async (message) =>
      this.calls.sendStop(
        organizationOf(message),
        message.subject,
        message.data as StopJob,
      ),
    );
    this.jobs.receiveLong(NOTIFY_OF_CALL, async (message) =>
      this.calls.sendStarted(
        organizationOf(message),
        message.subject,
        message.data as StartedJob,
      ),
    );
    this.jobs.receiveLong(NOTIFY_OF_RECORDING, async (message) =>
      this.recording.send(
        organizationOf(message),
        message.data as RecordingJob,
      ),
    );
  }
}

function organizationOf({ organizationid, type }: Message): string {
  if (organizationid === undefined)
    throw new Error(`The job ${type} names no organization`);
  return organizationid;
}
