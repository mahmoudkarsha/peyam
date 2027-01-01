import { Injectable, type OnModuleInit } from "@nestjs/common";
import {
  type LoginPathAnswer,
  LoginPaths,
  type LoginPathRequest,
} from "@/shared/authentication/login-paths.js";
import { MemberSessionService } from "../../../application/member-session.service.js";

/** A login works in no organization until it enters one, so this address is where every new device arrives. */
@Injectable()
export class SingleDeviceRules implements OnModuleInit {
  constructor(
    private readonly paths: LoginPaths,
    private readonly sessions: MemberSessionService,
  ) {}

  onModuleInit(): void {
    this.paths.after("/organization/set-active", async (request, answer) =>
      this.entered(request, answer),
    );
  }

  private async entered(
    { userId, sessionId }: LoginPathRequest,
    { isOk, body }: LoginPathAnswer,
  ): Promise<void> {
    // `null` when they left the organization without entering another one.
    const { id } = (body ?? {}) as { readonly id?: unknown };
    if (
      !isOk ||
      typeof id !== "string" ||
      userId === undefined ||
      sessionId === undefined
    )
      return;
    await this.sessions.entered(id, userId, sessionId);
  }
}
