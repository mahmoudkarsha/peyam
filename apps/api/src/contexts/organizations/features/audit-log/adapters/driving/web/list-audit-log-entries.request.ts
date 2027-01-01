import { IsOptional, IsString, MaxLength } from "class-validator";
import { PageRequest } from "@/shared/http/page.js";

/** Which entries somebody wants. */
export class ListAuditLogEntriesRequest extends PageRequest {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  actorId?: string;
}
