import { Controller, Get, Query } from "@nestjs/common";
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
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import {
  type ChangeList,
  ChangeService,
} from "../../../application/change.service.js";

/** Since when. Unlike in other lists, the cursor must be there. */
export class ChangesQuery {
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  cursor!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

/** `/v1/changes` */
@Controller("v1/changes")
export class ChangeController {
  constructor(private readonly changes: ChangeService) {}

  @Needs("message:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { cursor, limit }: ChangesQuery,
  ): Promise<ChangeList> {
    return this.changes.list(caller, cursor, limit);
  }
}
