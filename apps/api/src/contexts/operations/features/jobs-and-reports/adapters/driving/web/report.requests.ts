import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from "class-validator";
import { KeysetPageRequest, PageRequest } from "@/shared/http/page.js";

/** As the contract's `QueueName`. */
const QUEUE = /^[a-z][a-z0-9]*([.-][a-z0-9]+)*$/;

/** The filters of the audit log. */
export class AuditLogRequest extends PageRequest {
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  actorId?: string;
}

/** The queue of one job. */
export class QueueRequest {
  @IsString()
  @MaxLength(100)
  @Matches(QUEUE)
  queue!: string;
}

/** Which failed jobs. */
export class FailedJobsRequest extends KeysetPageRequest {
  @IsString()
  @MaxLength(100)
  @Matches(QUEUE)
  queue!: string;
}
