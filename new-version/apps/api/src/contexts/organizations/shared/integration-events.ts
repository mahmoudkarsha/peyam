/** An organization is gone for good, some time after it was switched off. */
export class OrganizationDeleted {
  constructor(
    readonly organizationId: string,
    /** ISO 8601: an event travels as a job, and a `Date` would arrive as a text. */
    readonly deletedAt: string,
  ) {}
}

/** Nobody may use an organization any more: it was suspended, or its owner deleted it. Its work that is queued or running ends. */
export class OrganizationSuspended {
  constructor(
    readonly organizationId: string,
    readonly suspendedAt: string,
  ) {}
}
