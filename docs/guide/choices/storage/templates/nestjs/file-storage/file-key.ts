import { randomUUID } from "node:crypto";

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const FILE_KEY = new RegExp(`^(?:organizations/${UUID}/)?[0-9a-f]{2}/${UUID}$`);

/** Where a direct upload arrives. Nobody gets a link to read from here (DEP-FILE-11). */
export const INCOMING = "incoming/";

/**
 * A new random key: `3f/3f2a…`. The two-character folder keeps any one folder small.
 * With several customers it starts with theirs: `organizations/<id>/3f/3f2a…` (TENANT-05).
 */
export function newFileKey(organizationId?: string): string {
  const id = randomUUID();
  const folder = organizationId === undefined ? "" : `organizations/${organizationId}/`;
  return `${folder}${id.slice(0, 2)}/${id}`;
}

/** A new key for a direct upload: `incoming/3f/3f2a…`. */
export function newUploadKey(): string {
  return INCOMING + newFileKey();
}

/** Whether we made this key. It also stops `../`. */
export function isFileKey(key: string): boolean {
  return FILE_KEY.test(key);
}

export function isUploadKey(key: string): boolean {
  return key.startsWith(INCOMING) && isFileKey(key.slice(INCOMING.length));
}
