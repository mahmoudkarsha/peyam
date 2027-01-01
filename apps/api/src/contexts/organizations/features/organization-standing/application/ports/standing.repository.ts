import type { Standing } from "../../domain/standing.js";

/** Keeps the standing. Every call is inside `runFor(organizationId, …)`. */
export abstract class StandingRepository {
  /** Makes others who change this organization's standing wait until the transaction ends. */
  abstract lock(organizationId: string): Promise<void>;
  /** Missing when it was never suspended. */
  abstract find(organizationId: string): Promise<Standing | undefined>;
  /** Since when its owner deleted it, so that nobody can use it. Missing for all others. */
  abstract deletedAt(organizationId: string): Promise<Date | undefined>;
  abstract save(standing: Standing): Promise<void>;
}
