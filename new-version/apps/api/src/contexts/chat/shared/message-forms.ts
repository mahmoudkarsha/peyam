import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { IfGiven } from "@/shared/http/request-fields.js";
import type { NewMessageType } from "./message.js";

/** The longest text of a message. */
export const MAX_TEXT = 10_000;
/** The largest number of a message that the database can keep. */
export const MAX_NUMBER = 2_147_483_647;
const TYPES: readonly NewMessageType[] = [
  "TEXT",
  "FILE",
  "IMAGE",
  "AUDIO",
  "VOICE",
  "VIDEO",
  "LIKE",
];

/** What somebody writes, over HTTP and over the live connection. Whether text and file fit the type is a rule of the feature. */
export class NewMessageRequest {
  @IsUUID()
  clientMessageId!: string;

  @IsIn(TYPES)
  type!: NewMessageType;

  @IfGiven()
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_TEXT)
  text?: string;

  @IfGiven()
  @IsUUID()
  fileId?: string;

  @IfGiven()
  @IsUUID()
  replyToMessageId?: string;
}

/** How far somebody is, over HTTP and over the live connection. */
export class ReceiptRequest {
  @IfGiven()
  @IsInt()
  @Min(0)
  @Max(MAX_NUMBER)
  deliveredNumber?: number;

  @IfGiven()
  @IsInt()
  @Min(0)
  @Max(MAX_NUMBER)
  readNumber?: number;
}
