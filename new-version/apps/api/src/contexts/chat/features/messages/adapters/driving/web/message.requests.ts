import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { IfGiven } from "@/shared/http/request-fields.js";
import type { NewMessageType } from "../../../../../shared/message.js";

const MAX_TEXT = 10_000;
/** The largest number of a message that the database can keep. */
const MAX_NUMBER = 2_147_483_647;
const TYPES: readonly NewMessageType[] = [
  "TEXT",
  "FILE",
  "IMAGE",
  "AUDIO",
  "VOICE",
  "VIDEO",
  "LIKE",
];

/** Which part of a conversation somebody wants. */
export class MessageHistoryQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_NUMBER)
  beforeNumber?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(MAX_NUMBER)
  afterNumber?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

/** What somebody writes. Whether text and file fit the type is a rule of the feature. */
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

/** The new text of a message. */
export class MessageChangesRequest {
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_TEXT)
  text!: string;
}

/** How far somebody is. */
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
