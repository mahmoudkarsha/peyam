import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Redis } from "ioredis";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";
import type { LivePerson } from "../live-message.js";
import { LiveTimes } from "../live-times.js";

/** An open connection, as all copies of the app know it. */
export interface OpenConnection extends LivePerson {
  readonly id: string;
}

/** Whether somebody is online, and else when they were seen last. */
export interface Presence {
  readonly isOnline: boolean;
  readonly lastSeenAt?: Date;
}

/** The most connections at once (`contracts/asyncapi.yaml`). */
export interface ConnectionLimits {
  readonly ofPerson: number;
  readonly ofOrganization: number;
}

/** Hears of everybody who came online or went offline. */
export type PresenceListener = (person: LivePerson) => Promise<void>;

const ONLINE = "live:online";
const keyOf = {
  person: ({ organizationId, userId }: LivePerson) =>
    `live:person:${memberOf({ organizationId, userId })}`,
  organization: (organizationId: string) =>
    `live:organization:${organizationId}`,
  seen: (organizationId: string) => `live:seen:${organizationId}`,
};
const memberOf = ({ organizationId, userId }: LivePerson) =>
  `${organizationId}/${userId}`;

/** KEYS: online, person, organization. ARGV: member, connection, now, end, most of a person, most of an organization, milliseconds. */
const OPEN = `
if redis.call("ZCOUNT", KEYS[2], ARGV[3], "+inf") >= tonumber(ARGV[5]) then return "FULL" end
if redis.call("ZCOUNT", KEYS[3], ARGV[3], "+inf") >= tonumber(ARGV[6]) then return "FULL" end
for index = 2, 3 do
  redis.call("ZREMRANGEBYSCORE", KEYS[index], "-inf", ARGV[3])
  redis.call("ZADD", KEYS[index], ARGV[4], ARGV[2])
  redis.call("PEXPIRE", KEYS[index], ARGV[7] * 2)
end
if redis.call("ZADD", KEYS[1], ARGV[4], ARGV[1]) == 1 then return "CAME" end
return "OPEN"`;

/** KEYS: online, person, organization, seen. ARGV: member, connection, now, user. Returns 1 when it was the last one. */
const CLOSE = `
redis.call("ZREM", KEYS[2], ARGV[2])
redis.call("ZREM", KEYS[3], ARGV[2])
if redis.call("ZCOUNT", KEYS[2], ARGV[3], "+inf") > 0 then return 0 end
if redis.call("ZREM", KEYS[1], ARGV[1]) == 0 then return 0 end
redis.call("HSET", KEYS[4], ARGV[4], ARGV[3])
return 1`;

/**
 * KEYS: online. ARGV: now, milliseconds. Whoever is in the list after their time had a copy that died: nobody said goodbye for them.
 * The names of the other keys are made from the first one, so that they begin the same.
 */
const SWEEP = `
local start = string.sub(KEYS[1], 1, -7)
local gone = {}
for _, member in ipairs(redis.call("ZRANGEBYSCORE", KEYS[1], "-inf", ARGV[1], "LIMIT", 0, 500)) do
  local ends = redis.call("ZREVRANGE", start .. "person:" .. member, 0, 0, "WITHSCORES")[2]
  if ends and tonumber(ends) > tonumber(ARGV[1]) then
    redis.call("ZADD", KEYS[1], ends, member)
  else
    local organization, user = string.match(member, "^(.-)/(.+)$")
    local seen = redis.call("ZSCORE", KEYS[1], member) - ARGV[2]
    redis.call("ZREM", KEYS[1], member)
    redis.call("HSET", start .. "seen:" .. organization, user, string.format("%.0f", seen))
    gone[#gone + 1] = member
  end
end
return gone`;

/**
 * Who is connected, over all copies of the app, in the Redis that writes to disk. It counts for the limits, and it says who is online: from
 * the first connection until the last one ends, or until a minute after the last sign of life when nobody said goodbye.
 */
@Injectable()
export class ConnectionRegister {
  private readonly logger = new Logger(ConnectionRegister.name);
  private readonly listeners: PresenceListener[] = [];

  constructor(
    @Inject(MEMORY_STORE) private readonly redis: Redis,
    private readonly times: LiveTimes,
  ) {}

  /** Called in `onModuleInit` of the feature that tells it. */
  whenChanged(listener: PresenceListener): void {
    this.listeners.push(listener);
  }

  /**
   * How many are open now.
   *
   * @throws Error when Redis is away.
   */
  async count(
    person: LivePerson,
  ): Promise<{ ofPerson: number; ofOrganization: number }> {
    const now = Date.now();
    const [ofPerson, ofOrganization] = await Promise.all([
      this.redis.zcount(keyOf.person(person), now, "+inf"),
      this.redis.zcount(keyOf.organization(person.organizationId), now, "+inf"),
    ]);
    return { ofPerson, ofOrganization };
  }

  /**
   * How many people are online, over all organizations. Somebody in two of them is two people here.
   *
   * @throws Error when Redis is away.
   */
  async countOnline(): Promise<number> {
    return this.redis.zcount(ONLINE, Date.now(), "+inf");
  }

  /**
   * Notes a new connection. False when there are too many already.
   *
   * @throws Error when Redis is away.
   */
  async open(
    connection: OpenConnection,
    { ofPerson, ofOrganization }: ConnectionLimits,
  ): Promise<boolean> {
    const now = Date.now();
    const { aliveMs } = this.times;
    const result = await this.redis.eval(
      OPEN,
      3,
      ONLINE,
      keyOf.person(connection),
      keyOf.organization(connection.organizationId),
      memberOf(connection),
      connection.id,
      now,
      now + aliveMs,
      ofPerson,
      ofOrganization,
      aliveMs,
    );
    if (result === "CAME") await this.tell([connection]);
    return result !== "FULL";
  }

  /** The connection ended. Without Redis, its time runs out by itself. */
  async close(connection: OpenConnection): Promise<void> {
    await this.tried(async () => {
      const wasLast = await this.redis.eval(
        CLOSE,
        4,
        ONLINE,
        keyOf.person(connection),
        keyOf.organization(connection.organizationId),
        keyOf.seen(connection.organizationId),
        memberOf(connection),
        connection.id,
        Date.now(),
        connection.userId,
      );
      if (wasLast === 1) await this.tell([connection]);
    });
  }

  /** The connection ended, and its client comes back at once: nobody has to hear of that. Who doesn't come back is found by `sweep`. */
  async pause(connection: OpenConnection): Promise<void> {
    await this.tried(async () => {
      await this.redis
        .multi()
        .zrem(keyOf.person(connection), connection.id)
        .zrem(keyOf.organization(connection.organizationId), connection.id)
        .exec();
    });
  }

  /**
   * These connections live.
   *
   * @throws Error when Redis is away.
   */
  async beat(connections: readonly OpenConnection[]): Promise<void> {
    const { aliveMs } = this.times;
    const ends = Date.now() + aliveMs;
    const came: LivePerson[] = [];
    const steps = 200;
    for (let from = 0; from < connections.length; from += steps) {
      const some = connections.slice(from, from + steps);
      const pipeline = this.redis.pipeline();
      for (const connection of some) {
        // The first answer says whether everybody thought that they were gone, such as after Redis was away for long.
        pipeline.zadd(ONLINE, ends, memberOf(connection));
        for (const key of [
          keyOf.person(connection),
          keyOf.organization(connection.organizationId),
        ])
          pipeline.zadd(key, ends, connection.id).pexpire(key, aliveMs * 2);
      }
      // oxlint-disable-next-line no-await-in-loop -- one after the other, so that Redis isn't busy with one long answer
      const answers = (await pipeline.exec()) ?? [];
      const failed = answers.find(([error]) => error !== null);
      if (failed !== undefined) throw failed[0] ?? new Error("Redis is away");
      const each = answers.length / some.length;
      came.push(...some.filter((_, at) => answers[at * each]?.[1] === 1));
    }
    await this.tell(came);
  }

  /**
   * Finds who is offline since a copy of the app died. Every copy may call it: each person is found once.
   *
   * @throws Error when Redis is away.
   */
  async sweep(): Promise<void> {
    const gone = (await this.redis.eval(
      SWEEP,
      1,
      ONLINE,
      Date.now(),
      this.times.aliveMs,
    )) as string[];
    await this.tell(
      gone.map((member) => {
        const [organizationId = "", userId = ""] = member.split("/");
        return { organizationId, userId };
      }),
    );
  }

  /**
   * In the order of the people.
   *
   * @throws Error when Redis is away.
   */
  async presencesOf(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<Presence[]> {
    if (userIds.length === 0) return [];
    const [online, seen] = await Promise.all([
      this.redis.zmscore(
        ONLINE,
        ...userIds.map((userId) => memberOf({ organizationId, userId })),
      ),
      this.redis.hmget(keyOf.seen(organizationId), ...userIds),
    ]);
    return userIds.map((_, at) => {
      if (online[at] != null) return { isOnline: true };
      const lastSeen = seen[at];
      return lastSeen == null
        ? { isOnline: false }
        : { isOnline: false, lastSeenAt: new Date(Number(lastSeen)) };
    });
  }

  /**
   * Whether this one connection lives, on whatever copy of the app. One whose copy died counts until a minute after its last sign of life.
   *
   * @throws Error when Redis is away.
   */
  async isOpen({
    id,
    organizationId,
    userId,
  }: OpenConnection): Promise<boolean> {
    const ends = await this.redis.zscore(
      keyOf.person({ organizationId, userId }),
      id,
    );
    return ends !== null && Number(ends) > Date.now();
  }

  /**
   * Forgets when somebody was seen, because they left the organization.
   *
   * @throws Error when Redis is away.
   */
  async forget({ organizationId, userId }: LivePerson): Promise<void> {
    await this.redis.hdel(keyOf.seen(organizationId), userId);
  }

  /**
   * Forgets when the people of an organization were seen, because it is removed. Whether there was something.
   *
   * @throws Error when Redis is away.
   */
  async forgetOrganization(organizationId: string): Promise<boolean> {
    return (await this.redis.del(keyOf.seen(organizationId))) === 1;
  }

  private async tell(people: readonly LivePerson[]): Promise<void> {
    for (const { organizationId, userId } of people)
      for (const listener of this.listeners)
        try {
          // oxlint-disable-next-line no-await-in-loop -- a whole copy that died would be thousands at once
          await listener({ organizationId, userId });
        } catch (error) {
          this.logger.error({ err: error }, "a listener of presence failed");
        }
  }

  private async tried(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.logger.warn({ err: error }, "a connection stays noted for a minute");
    }
  }
}
