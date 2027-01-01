/** What a limit may be. All of them are whole numbers. */
export interface LimitRule {
  readonly defaultValue: number;
  readonly minimum: number;
  readonly maximum: number;
}

const between = (
  minimum: number,
  maximum: number,
  defaultValue: number,
): LimitRule => ({ minimum, maximum, defaultValue });

/** The limits that a super admin changes while the product runs, with the names of the contract. */
export const LIMITS = {
  /** Of one address. An office behind one address is many people, so it only stops programs that run wild. */
  addressRequestsPerMinute: between(100, 100_000, 600),
} as const satisfies Record<string, LimitRule>;

/** The name of a limit, in the contract and in the table `platform_limits`. */
export type LimitName = keyof typeof LIMITS;
