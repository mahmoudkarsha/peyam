import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { LiveSender } from "@/shared/live/live-sender.js";
import { NoteService } from "./note.service.js";

/** Shows who reads a note at the moment. Nothing is saved. */
@Injectable()
export class NoteReadingService {
  constructor(
    private readonly notes: NoteService,
    private readonly live: LiveSender,
  ) {}

  /**
   * Tells the others in the organization.
   *
   * @throws NoteNotFoundError when the organization has no such note.
   */
  async tell(caller: MemberCaller, noteId: string): Promise<void> {
    const { organizationId, id: userId } = caller;
    // Its transaction is over when it answers. Only then is something sent.
    await this.notes.get(caller, noteId);
    await this.live.toOrganization(
      organizationId,
      { type: "NOTE_READING", body: { noteId, userId } },
      { exceptUserId: userId },
    );
  }
}
