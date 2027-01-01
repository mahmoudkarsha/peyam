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

/** Somebody was removed from an organization, or left it. What only counts for members ends: groups, a call, open connections. */
export class MemberLeft {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly leftAt: string,
  ) {}
}

/** Somebody has another role in an organization. What they may do changes at once, also in open connections. */
export class MemberRoleChanged {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly changedAt: string,
  ) {}
}

/** An owner changed the settings of the organization. Whoever shows them reads them again. */
export class OrganizationSettingsChanged {
  constructor(
    readonly organizationId: string,
    readonly changedAt: string,
  ) {}
}

/** An owner switched the recording of calls on or off. Every member has to be told. */
export class RecordingSwitched {
  constructor(
    readonly organizationId: string,
    readonly recordingEnabled: boolean,
    /** Says which change it was. Whoever is told later looks whether it is still the newest one. */
    readonly changedAt: string,
  ) {}
}
