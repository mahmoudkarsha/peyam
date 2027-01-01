import { Inject, Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";
import {
  CallMemory,
  type IceCandidate,
} from "../../../application/ports/call-memory.js";
import { LONGEST_MS, RINGS_MS } from "../../../domain/call-rules.js";

/** It rings for 45 seconds, and a job ends it a little later. */
const SIGNALS_MS = RINGS_MS + 30_000;
/** More than any browser finds. */
const MOST_CANDIDATES = 100;
const BETWEEN_MS = 1000;
/** A plan that got lost is forgotten after this time. */
const PLAN_MS = 5000;
/** Events of a room can come a while after its call is over. */
const OWNER_MS = LONGEST_MS + 20 * 60 * 60_000;

const keyOf = (what: string, callId: string) => `calls:${what}:${callId}`;

/** In the Redis that all copies of the app share. */
@Injectable()
export class RedisCallMemory extends CallMemory {
  constructor(@Inject(MEMORY_STORE) private readonly redis: Redis) {
    super();
  }

  async keepOffer(callId: string, offer: string): Promise<void> {
    await this.redis.set(keyOf("offer", callId), offer, "PX", SIGNALS_MS);
  }

  async offerOf(callId: string): Promise<string | undefined> {
    return (await this.redis.get(keyOf("offer", callId))) ?? undefined;
  }

  async keepCandidate(callId: string, candidate: IceCandidate): Promise<void> {
    const key = keyOf("candidates", callId);
    await this.redis
      .multi()
      .rpush(key, JSON.stringify(candidate))
      .ltrim(key, 0, MOST_CANDIDATES - 1)
      .pexpire(key, SIGNALS_MS)
      .exec();
  }

  async takeCandidates(callId: string): Promise<IceCandidate[]> {
    const key = keyOf("candidates", callId);
    const [list] =
      (await this.redis.multi().lrange(key, 0, -1).del(key).exec()) ?? [];
    const found = (list?.[1] ?? []) as string[];
    return found.map((text) => JSON.parse(text) as IceCandidate);
  }

  async forget(callId: string): Promise<void> {
    await this.redis.del(keyOf("offer", callId), keyOf("candidates", callId));
  }

  async mayTellPeople(callId: string): Promise<boolean> {
    await this.redis.del(keyOf("plan", callId));
    return this.first(keyOf("told", callId), BETWEEN_MS);
  }

  async mayPlanTelling(callId: string): Promise<boolean> {
    return this.first(keyOf("plan", callId), PLAN_MS);
  }

  async rememberOwner(callId: string, organizationId: string): Promise<void> {
    await this.redis.set(
      keyOf("owner", callId),
      organizationId,
      "PX",
      OWNER_MS,
    );
  }

  async ownerOf(callId: string): Promise<string | undefined> {
    return (await this.redis.get(keyOf("owner", callId))) ?? undefined;
  }

  private async first(key: string, ms: number): Promise<boolean> {
    return (await this.redis.set(key, "1", "PX", ms, "NX")) === "OK";
  }
}
