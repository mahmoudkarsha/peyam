/** Where files are shown in the chat. Every call is inside `runFor(organizationId, …)`. */
export abstract class SentFiles {
  abstract isShownTo(userId: string, fileId: string): Promise<boolean>;
}
