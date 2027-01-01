import {
  OrganizationWasSuspended,
  type StandingEvent,
  SuspensionWasLifted,
} from "./standing.events.js";

/** Since when an organization is refused, and why. */
export interface Suspension {
  readonly at: Date;
  readonly reason: string;
}

/** Whether a super admin lets an organization work. */
export interface StandingState {
  readonly organizationId: string;
  readonly suspension?: Suspension | undefined;
}

/** The standing of one organization. */
export class Standing {
  private readonly events: StandingEvent[] = [];

  private constructor(private current: StandingState) {}

  /** Of an organization that nobody has suspended. */
  static ofNew(organizationId: string): Standing {
    return new Standing({ organizationId });
  }

  static restore(state: StandingState): Standing {
    return new Standing(state);
  }

  get state(): StandingState {
    return this.current;
  }

  /** Suspending again replaces the reason. */
  suspend(reason: string, at: Date): void {
    this.current = { ...this.current, suspension: { at, reason } };
    this.events.push(new OrganizationWasSuspended(reason, at));
  }

  /** Changes nothing when it isn't suspended. */
  lift(at: Date): void {
    if (this.current.suspension === undefined) return;
    this.current = { ...this.current, suspension: undefined };
    this.events.push(new SuspensionWasLifted(at));
  }

  /** What happened since the last time somebody asked. */
  takeEvents(): readonly StandingEvent[] {
    return this.events.splice(0);
  }
}
