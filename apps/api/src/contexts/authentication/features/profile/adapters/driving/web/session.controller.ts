import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import {
  AllowWhenSuspended,
  AllowWithoutSecondStep,
} from "@/shared/authentication/marks.js";
import { AnyUser } from "@/shared/authorization/authorization.guard.js";
import { UnauthenticatedError } from "@/shared/errors/shared-errors.js";
import type { Page } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import type { OwnSession } from "../../../application/ports/session.repository.js";
import { SessionService } from "../../../application/session.service.js";

/** A session, as the contract describes it. */
interface SessionResponse {
  id: string;
  /** Whether it is the one that asks. */
  current: boolean;
  userAgent?: string;
  ipAddress?: string;
  createdAt: string;
  updatedAt: string;
}

/** `/v1/me/sessions`: where somebody is logged in. */
@AnyUser()
@AllowWhenSuspended()
@AllowWithoutSecondStep()
@Controller("v1/me/sessions")
export class SessionController {
  constructor(private readonly sessions: SessionService) {}

  @Get()
  async list(
    @CurrentUser() { id, sessionId }: PersonCaller,
  ): Promise<Page<SessionResponse>> {
    const all = await this.sessions.list(id, sessionId);
    return { items: all.map((session) => toResponse(session, sessionId)) };
  }

  @Post("revoke-others")
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeOthers(
    @CurrentUser() { id, sessionId }: PersonCaller,
  ): Promise<void> {
    if (sessionId === undefined) throw new UnauthenticatedError();
    await this.sessions.endOthers(id, sessionId);
  }

  @Delete(":sessionId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async end(
    @CurrentUser() { id }: PersonCaller,
    @IdParam("sessionId") sessionId: string,
  ): Promise<void> {
    await this.sessions.end(id, sessionId);
  }
}

function toResponse(
  { createdAt, updatedAt, ...session }: OwnSession,
  currentId: string | undefined,
): SessionResponse {
  return {
    ...session,
    current: session.id === currentId,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}
