import { Global, Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { OperatorLimits } from "@/shared/operator-settings/operator-limits.js";
import { RateLimiter } from "./rate-limiter.js";
import { RedisThrottlerStorage } from "./redis-throttler-storage.js";

@Global()
@Module({ providers: [RateLimiter], exports: [RateLimiter] })
class CountersModule {}

/** Limits how many requests one address may send. A stricter limit is on the endpoint, with `@Throttle()`. */
@Module({
  imports: [
    CountersModule,
    ThrottlerModule.forRootAsync({
      inject: [RateLimiter, OperatorLimits],
      useFactory: (limiter: RateLimiter, limits: OperatorLimits) => ({
        throttlers: [
          {
            ttl: 60_000,
            // Asked for each request: a super admin can change it at any moment.
            limit: () => limits.of("addressRequestsPerMinute"),
          },
        ],
        storage: new RedisThrottlerStorage(limiter),
      }),
    }),
  ],
  exports: [ThrottlerModule],
})
export class RateLimitsModule {}
