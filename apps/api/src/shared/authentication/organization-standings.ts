import { Injectable } from "@nestjs/common";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { RefusedCallerError } from "./refusal.js";

/** What an organization may do right now. */
export interface OrganizationStanding {
  /** Also when its owner deleted it, and its data waits for the removal. */
  readonly isSuspended: boolean;
}

/** Reads the standing of an organization. Asked for every request, so it must be quick. */
export type FindStanding = (
  organizationId: string,
) => Promise<OrganizationStanding>;

/** Nothing can suspend an organization then. */
const WITHOUT_THE_FEATURE: OrganizationStanding = { isSuspended: false };

/**
 * Whether an organization is suspended. The guards are here and the standing is kept in the area `organizations`, which this folder can't
 * ask. So that area says at the start how they are read. Without it, no organization is suspended.
 */
@Injectable()
export class OrganizationStandings {
  private findStanding: FindStanding | undefined;

  /** Called once, in `onModuleInit` of the feature that keeps it. */
  findWith(find: FindStanding): void {
    this.findStanding = find;
  }

  async find(organizationId: string): Promise<OrganizationStanding> {
    return this.findStanding?.(organizationId) ?? WITHOUT_THE_FEATURE;
  }
}

/** The answer to everybody of a suspended organization. */
export function suspended(): RefusedCallerError {
  return new RefusedCallerError(
    ErrorCode.ORGANIZATION_SUSPENDED,
    "This organization is suspended. Ask support.",
  );
}
