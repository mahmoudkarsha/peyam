import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import {
  NoOrganizationError,
  UnauthenticatedError,
} from "@/shared/errors/shared-errors.js";
import type { MemberCaller, PersonCaller } from "./caller.js";

/** A request, after the guard has seen it. */
export type AuthenticatedRequest = Request & { user?: PersonCaller };

/** The person who is logged in. For what belongs to them and not to an organization, such as their profile. */
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): PersonCaller => callerIn(context),
);

/** The person who is logged in, with the organization that they work in. */
export const CurrentMember = createParamDecorator(
  (_: unknown, context: ExecutionContext): MemberCaller =>
    memberOf(callerIn(context)),
);

/** @throws NoOrganizationError when the person has chosen none (AUTHZ-CUST-03e). */
export function memberOf(caller: PersonCaller): MemberCaller {
  const { organizationId } = caller;
  if (organizationId === undefined) throw new NoOrganizationError();
  return { ...caller, organizationId };
}

function callerIn(context: ExecutionContext): PersonCaller {
  const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (user === undefined) throw new UnauthenticatedError();
  return user;
}
