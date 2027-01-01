import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { type Count, RateLimiter } from "@/shared/rate-limits/rate-limiter.js";

const HOUR_MS = 60 * 60_000;
const PERSON_PER_HOUR = 10;
const ORGANIZATION_PER_HOUR = 20;

/** Each of them says that an address has an account, outside of the organization. */
const TELLING: ReadonlySet<ErrorCode> = new Set([
  ErrorCode.ACCOUNT_EXISTS,
  ErrorCode.ACCOUNT_IN_OTHER_CUSTOMER,
]);

/**
 * Whoever adds or invites somebody hears clearly that the address has an account already. So nobody may ask that about many addresses: after
 * some of these answers, adding and inviting wait, for every address, or the refusal itself would be the answer.
 */
@Injectable()
export class AddressRefusals {
  constructor(private readonly limiter: RateLimiter) {}

  /**
   * Does something for an address, and counts when it is refused because of an account.
   *
   * @throws RateLimitedError when the person or the organization heard it too often in this hour.
   */
  async watch<Result>(
    { id, organizationId }: MemberCaller,
    work: () => Promise<Result>,
  ): Promise<Result> {
    const byPerson = `refused-addresses:person:${id}`;
    const byOrganization = `refused-addresses:organization:${organizationId}`;
    refuseAbove(
      PERSON_PER_HOUR - 1,
      await this.limiter.look(byPerson, HOUR_MS),
    );
    refuseAbove(
      ORGANIZATION_PER_HOUR - 1,
      await this.limiter.look(byOrganization, HOUR_MS),
    );
    try {
      return await work();
    } catch (error) {
      if (error instanceof DomainError && TELLING.has(error.code)) {
        // Many at once all looked before the first one was counted: above the limit, the answer doesn't come.
        const ofPerson = await this.limiter.count(byPerson, HOUR_MS);
        const ofAll = await this.limiter.count(byOrganization, HOUR_MS);
        refuseAbove(PERSON_PER_HOUR, ofPerson);
        refuseAbove(ORGANIZATION_PER_HOUR, ofAll);
      }
      throw error;
    }
  }
}

function refuseAbove(most: number, { hits, endsInMs }: Count): void {
  if (hits > most) throw new RateLimitedError(Math.ceil(endsInMs / 1000));
}
