import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { fromNodeHeaders } from "better-auth/node";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { rememberCaller } from "@/shared/security-events/security-events.js";
import { CallerFinder } from "./caller-finder.js";
import type { AuthenticatedRequest } from "./current-caller.js";
import { PUBLIC } from "./marks.js";
import { mayComeFromAnotherSite } from "./other-site.js";

/** Asks Nest for the addresses of our web apps. */
export const OUR_ORIGINS = Symbol("The addresses of our web apps");

/** Refuses every request without a login, except on endpoints marked with `@Public()`. */
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly callers: CallerFinder,
    @Inject(OUR_ORIGINS) private readonly ourOrigins: readonly string[],
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const places = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, places)) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const headers = fromNodeHeaders(request.headers);
    if (mayComeFromAnotherSite(request.method, headers, this.ourOrigins))
      throw new ForbiddenError();
    const caller = await this.callers.find(headers);
    // For the security events of this request.
    rememberCaller({
      userId: caller.id,
      organizationId: caller.organizationId,
    });
    request.user = caller;
    return true;
  }
}
