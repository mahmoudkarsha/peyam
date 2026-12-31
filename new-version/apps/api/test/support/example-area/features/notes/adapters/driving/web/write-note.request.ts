import { IsNotEmpty, IsString, MaxLength } from "class-validator";

/** What somebody sends to write a note. */
export class WriteNoteRequest {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;
}
