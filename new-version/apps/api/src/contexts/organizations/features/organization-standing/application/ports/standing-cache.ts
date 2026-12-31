import type { OrganizationStanding } from "@/shared/authentication/organization-standings.js";

/** Remembers the standing of organizations for a short time. Never fails: then nothing is remembered. */
export abstract class StandingCache {
  abstract get(
    organizationId: string,
  ): Promise<OrganizationStanding | undefined>;
  abstract set(
    organizationId: string,
    standing: OrganizationStanding,
  ): Promise<void>;
  abstract forget(organizationId: string): Promise<void>;
}
