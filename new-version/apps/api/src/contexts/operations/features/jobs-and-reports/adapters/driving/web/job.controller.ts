import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { mapPage } from "@/shared/http/page.js";
import { FailedJobsAdministration } from "../../../application/failed-jobs.service.js";
import { FailedJobsRequest, QueueRequest } from "./report.requests.js";
import { toJobResponse } from "./report.responses.js";

const MAX_JOB_ID = 255;

/** Failed jobs, only for super admins. */
@Controller("v1/operations")
export class JobController {
  constructor(private readonly jobs: FailedJobsAdministration) {}

  @Needs("platformJob:read")
  @Get("job-queues")
  async queues() {
    return { items: await this.jobs.queues() };
  }

  @Needs("platformJob:read")
  @Get("failed-jobs")
  async list(
    @CurrentUser() { id }: PersonCaller,
    @Query() { queue, limit, cursor }: FailedJobsRequest,
  ) {
    const page = await this.jobs.list(id, queue, { limit, cursor });
    return mapPage(page, toJobResponse);
  }

  @Needs("platformJob:retry")
  @Post("failed-jobs/:jobId/retry")
  @HttpCode(HttpStatus.NO_CONTENT)
  async retry(
    @Param("jobId") jobId: string,
    @Query() { queue }: QueueRequest,
  ): Promise<void> {
    if (jobId.length > MAX_JOB_ID)
      throw new ValidationFailedError([{ field: "jobId", code: "TOO_LONG" }]);
    await this.jobs.retry(queue, jobId);
  }
}
