/** What the organization allows. */
export abstract class UploadRules {
  /** The largest file, in bytes: what its owners chose, and never more than the server takes. */
  abstract largestUpload(organizationId: string): Promise<number>;
}
