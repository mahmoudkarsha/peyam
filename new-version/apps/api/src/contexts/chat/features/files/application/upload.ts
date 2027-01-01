import type { FilePurpose } from "../domain/file.js";

/** Somebody in an organization. */
export interface FilePerson {
  readonly organizationId: string;
  readonly userId: string;
}

/** A file that comes through the app, with its content. */
export interface Upload extends FilePerson {
  readonly purpose: FilePurpose;
  readonly name: string;
  readonly content: Buffer;
  readonly idempotencyKey?: string | undefined;
}

/** A large file that goes to the storage directly. */
export interface AnnouncedUpload extends FilePerson {
  readonly name: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly idempotencyKey?: string | undefined;
}
