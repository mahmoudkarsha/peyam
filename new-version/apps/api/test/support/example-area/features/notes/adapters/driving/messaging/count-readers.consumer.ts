import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Message } from "@/shared/messaging/message.js";
import {
  COUNT_READERS,
  NoteReadersService,
} from "../../../application/note-readers.service.js";

/** Does the job `count-readers`, in a worker. */
@Injectable()
export class CountReadersConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly readers: NoteReadersService,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(COUNT_READERS, async (message) => this.handle(message));
  }

  private async handle({ organizationid, subject }: Message): Promise<void> {
    if (organizationid === undefined)
      throw new Error("A job without an organization");
    await this.readers.countReader(organizationid, subject);
  }
}
