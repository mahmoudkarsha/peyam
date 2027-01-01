import { Redis } from "ioredis";
import { Client } from "pg";
import { OPERATOR_DATABASE, REDIS } from "./databases.js";

/**
 * Forgets the jobs that the test file before this one left: in the outbox of this worker's database, and in its part of Redis. Many files start
 * the app without its jobs, and the next one would do them: it would send the notifications of other people.
 */
const database = new Client({ connectionString: OPERATOR_DATABASE });
const redis = new Redis(REDIS);
try {
  await database.connect();
  await database.query("delete from public.outbox");
  for await (const found of redis.scanStream({ match: "api:*", count: 1000 })) {
    const keys = found as string[];
    if (keys.length > 0) await redis.unlink(...keys);
  }
} finally {
  redis.disconnect();
  await database.end();
}
