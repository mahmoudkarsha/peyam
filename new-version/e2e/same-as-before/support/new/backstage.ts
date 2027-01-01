// What no client of the new version can do: the recorder delivering a video, and days passing for a recording. It
// reaches into the new database, storage and queue, as a stand-in for the outside and for time, never to read an answer
// that a test compares.
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { Client } from "pg";
import { setting } from "./settings.config.ts";

/** As the administrator of the database: the login of the API sees one organization at a time. */
async function query(
  text: string,
  values: unknown[],
): Promise<Record<string, unknown>[]> {
  const address = new URL(setting("MIGRATE_DATABASE_URL"));
  address.username = "postgres";
  address.password = setting("POSTGRES_PASSWORD");
  const client = new Client({ connectionString: address.href });
  await client.connect();
  try {
    return (await client.query<Record<string, unknown>>(text, values)).rows;
  } finally {
    await client.end();
  }
}

/** Where the API told the recorder to put the video. */
export async function recordingPlace(call: string): Promise<string> {
  const [found] = await query(
    "select storage_key from calls.recordings where call_id = $1",
    [call],
  );
  if (found === undefined) throw new Error(`no recording of the call ${call}`);
  return String(found["storage_key"]);
}

/** Puts a file into the new storage, as the recorder does. */
export async function store(key: string, content: Buffer): Promise<void> {
  const storage = new S3Client({
    endpoint: setting("S3_ENDPOINT"),
    region: setting("S3_REGION"),
    forcePathStyle: true,
    credentials: {
      accessKeyId: setting("S3_ACCESS_KEY"),
      secretAccessKey: setting("S3_SECRET_KEY"),
    },
  });
  const command = {
    Bucket: setting("S3_BUCKET"),
    Key: key,
    Body: content,
    ContentType: "video/mp4",
  };
  await storage.send(new PutObjectCommand(command));
  storage.destroy();
}

/** Makes one recording older, and lets the worker run the daily job that deletes old ones. */
export async function daysPass(call: string, days: number): Promise<void> {
  const changed = await query(
    `update calls.recordings set started_at = started_at - $2 * interval '1 day',
       began_at = began_at - $2 * interval '1 day', ended_at = ended_at - $2 * interval '1 day'
     where call_id = $1 returning id`,
    [call, days],
  );
  if (changed.length === 0) throw new Error(`no recording of the call ${call}`);
  const connection = new Redis(setting("MEMORY_STORE_URL"), {
    maxRetriesPerRequest: null,
  });
  const queue = new Queue("schedules", { connection, prefix: "api:bull" });
  await queue.add("delete-old-recordings", {}, { removeOnComplete: true });
  await queue.close();
  await connection.quit();
}
