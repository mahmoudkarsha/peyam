import { Type } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNotEmptyObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

/** The longest offer or answer. */
const LONGEST_DESCRIPTION = 100_000;

/** About which call. */
export class CallMessage {
  @IsUUID()
  callId!: string;
}

/** `CALL_START`. */
export class CallStartMessage {
  @IsUUID()
  conversationId!: string;

  @IsBoolean()
  video!: boolean;
}

/** `CALL_OFFER`. */
export class CallOfferMessage extends CallMessage {
  @IsString()
  @IsNotEmpty()
  @MaxLength(LONGEST_DESCRIPTION)
  offer!: string;
}

/** `CALL_ANSWER`. */
export class CallAnswerMessage extends CallMessage {
  @IsString()
  @IsNotEmpty()
  @MaxLength(LONGEST_DESCRIPTION)
  answer!: string;
}

/** What `RTCIceCandidate.toJSON()` gives. An empty text says that there are no more. */
export class IceCandidateMessage {
  @IsString()
  @MaxLength(2000)
  candidate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  sdpMid?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  sdpMLineIndex?: number;
}

/** `ICE_CANDIDATE_SEND`. */
export class IceCandidateSendMessage extends CallMessage {
  @IsNotEmptyObject({ nullable: false })
  @ValidateNested()
  @Type(() => IceCandidateMessage)
  candidate!: IceCandidateMessage;
}

/** `SCREEN_SHARING_SEND`. */
export class ScreenSharingSendMessage extends CallMessage {
  @IsBoolean()
  active!: boolean;
}
