import { randomUUID } from "node:crypto";

/** Where direct uploads arrive. Nobody gets a link to read from here, and the gateway takes uploads only here (DEP-FILE-04c, DEP-FILE-11). */
export const INCOMING = "incoming/";

/** Everything of an organization, without what is still arriving. */
export const folderOf = (organizationId: string): string =>
  `organizations/${organizationId}/`;

/**
 * A new random key for a file of an organization: `organizations/<id>/3f/3f2a…` (TENANT-05). The two-character folder keeps any one
 * folder small.
 */
export function newFileKey(organizationId: string): string {
  const id = randomUUID();
  return `${folderOf(organizationId)}${id.slice(0, 2)}/${id}`;
}

/** A new random key for a direct upload: `incoming/organizations/<id>/3f/3f2a…`. */
export function newUploadKey(organizationId: string): string {
  return INCOMING + newFileKey(organizationId);
}
