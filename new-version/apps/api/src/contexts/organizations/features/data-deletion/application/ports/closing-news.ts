/** Saves, with the deletion, that every organization of a customer has to hear of it. */
export abstract class ClosingNews {
  abstract customerClosed(organizationIds: readonly string[]): Promise<void>;
}

/** The job for it, one for each organization, whose ID is its subject. */
export const TELL_ORGANIZATION_CLOSED = "tell-organization-closed";
