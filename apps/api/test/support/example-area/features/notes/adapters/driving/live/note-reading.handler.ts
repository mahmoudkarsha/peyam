import { Injectable, type OnModuleInit } from "@nestjs/common";
import { LiveMessages } from "@/shared/live/messages/live-messages.js";
import { NoteReadingService } from "../../../application/note-reading.service.js";
import { NoteReadingMessage } from "./note-reading.message.js";

/** Takes the live message of a client that shows a note. */
@Injectable()
export class NoteReadingHandler implements OnModuleInit {
  constructor(
    private readonly messages: LiveMessages,
    private readonly reading: NoteReadingService,
  ) {}

  onModuleInit(): void {
    this.messages.on(
      {
        type: "NOTE_READING_SEND",
        needs: "conversation:read",
        body: NoteReadingMessage,
        limit: { name: "note-reading", count: 5, seconds: 10 },
      },
      async ({ noteId }, { caller }) => {
        await this.reading.tell(caller, noteId);
        return undefined;
      },
    );
  }
}
