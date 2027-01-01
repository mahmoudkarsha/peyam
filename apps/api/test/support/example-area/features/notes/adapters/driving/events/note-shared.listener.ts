import { Injectable } from "@nestjs/common";
import { ListensTo } from "@/shared/events/listens-to.js";
import { NoteReadersService } from "../../../application/note-readers.service.js";
import { NoteShared } from "../../../../../shared/integration-events.js";

/** Starts counting the readers of a note once everybody can read it. */
@Injectable()
export class NoteSharedListener {
  constructor(private readonly readers: NoteReadersService) {}

  @ListensTo(NoteShared)
  async handle({ organizationId, noteId }: NoteShared): Promise<void> {
    await this.readers.countReadersLater(organizationId, noteId);
  }
}
