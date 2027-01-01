import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { IdempotencyKey, IdParam } from "@/shared/http/request-values.js";
import { ownKey } from "../../../../../shared/own-key.js";
import { PlanBook } from "../../../application/ports/plan-book.js";
import { CreatePlanRequest, UpdatePlanRequest } from "./plan.requests.js";
import { toPlanResponse } from "./plans-and-payments.responses.js";

/** `/v1/operations/plans`, for super admins. */
@Controller("v1/operations/plans")
export class PlanController {
  constructor(private readonly plans: PlanBook) {}

  @Needs("plan:read")
  @Get()
  async list() {
    return { items: (await this.plans.list()).map(toPlanResponse) };
  }

  @Needs("plan:update")
  @Post()
  @LocationOf("/v1/operations/plans")
  async create(
    @CurrentUser() caller: PersonCaller,
    @Body() body: CreatePlanRequest,
    @IdempotencyKey() key: string | undefined,
  ) {
    return toPlanResponse(await this.plans.create(body, ownKey(caller, key)));
  }

  @Needs("plan:update")
  @Patch(":planId")
  async change(
    @IdParam("planId") id: string,
    @Body() { version, ...changes }: UpdatePlanRequest,
  ) {
    return toPlanResponse(await this.plans.change(id, version, changes));
  }

  @Needs("plan:update")
  @Delete(":planId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@IdParam("planId") id: string): Promise<void> {
    await this.plans.remove(id);
  }

  @Needs("plan:update")
  @Post(":planId/retire")
  @HttpCode(HttpStatus.OK)
  async retire(@IdParam("planId") id: string) {
    return toPlanResponse(await this.plans.retire(id));
  }

  @Needs("plan:update")
  @Post(":planId/unretire")
  @HttpCode(HttpStatus.OK)
  async unretire(@IdParam("planId") id: string) {
    return toPlanResponse(await this.plans.unretire(id));
  }
}
