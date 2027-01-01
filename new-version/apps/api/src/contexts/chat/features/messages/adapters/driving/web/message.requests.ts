import { Type } from "class-transformer";
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { MAX_NUMBER, MAX_TEXT } from "../../../../../shared/message-forms.js";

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

/** The new text of a message. */
export class MessageChangesRequest {
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_TEXT)
  text!: string;
}
