import { randomUUID } from "node:crypto";

/**
 * A new random key for a file of an organization: `organizations/<id>/3f/3f2a…` (TENANT-05). The two-character folder keeps any one
 * folder small.
 */
export function newFileKey(organizationId: string): string {
  const id = randomUUID();
  return `organizations/${organizationId}/${id.slice(0, 2)}/${id}`;
}
