import { IsBoolean, IsIn, IsOptional, IsUUID } from "class-validator";
import { PageRequest } from "@/shared/http/page.js";
import type { MuteOrder } from "../../../application/call-moderation.service.js";
import type { CallView } from "../../../application/call-views.js";

/** Which calls somebody wants to see. */
export class ListCallsRequest extends PageRequest {
  @IsOptional()
  @IsIn(["NONE", "RINGING", "JOINED"])
  myState?: CallView["myState"];
}

/** Where a call begins. */
export class NewCallRequest {
  @IsUUID()
  conversationId!: string;

  @IsBoolean()
  video!: boolean;
}

/** What of whom is switched off. */
export class CallMuteRequest {
  @IsUUID()
  userId!: string;

  @IsIn(["MICROPHONE", "CAMERA", "SCREEN"])
  source!: MuteOrder["source"];
}
