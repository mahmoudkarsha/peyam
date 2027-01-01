/** What goes on everywhere together. Only sums: nothing here says anything of one organization, conversation or person (ADR 0006). */
export abstract class PlatformActivity {
  /** Undefined when nobody can say it at the moment. */
  abstract online(): Promise<number | undefined>;
  /** In the organizations that are in use. */
  abstract messagesSince(from: Date): Promise<number>;
}
