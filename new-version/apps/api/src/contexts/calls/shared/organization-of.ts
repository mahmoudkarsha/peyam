import type { Message } from "@/shared/messaging/message.js";

/** Whose job it is. Every job of this area belongs to an organization (TENANT-04b). */
export function organizationOf({ organizationid, type }: Message): string {
  if (organizationid === undefined)
    throw new Error(`A job without an organization: ${type}`);
  return organizationid;
}
