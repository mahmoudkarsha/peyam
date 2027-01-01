import { IsUUID } from "class-validator";

/** `NOTE_READING_SEND`, as `contracts/asyncapi.yaml` would describe it. */
export class NoteReadingMessage {
  @IsUUID()
  noteId!: string;
}
