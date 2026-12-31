/** The organization was suspended, or the reason was replaced. */
export class OrganizationWasSuspended {
  constructor(
    readonly reason: string,
    readonly at: Date,
  ) {}
}

/** The suspension was lifted. */
export class SuspensionWasLifted {
  constructor(readonly at: Date) {}
}

/** Everything that can happen to the standing. */
export type StandingEvent = OrganizationWasSuspended | SuspensionWasLifted;
