// What no client of the old version can do: the recorder delivering a video, and days passing for a recording. It
// reaches into the old database, storage and queue, as a stand-in for the outside and for time, never to read an
// answer that a test compares. The packages come from the old version's own `node_modules`.
import { setTimeout as sleep } from "node:timers/promises";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { MongoClient } from "mongodb";
import { setting } from "./settings.config.ts";

interface OldCall {
  _id: string;
  startedAt: Date;
  recording?: { key: string; status: string } | null;
}

async function database<T>(
  use: (calls: import("mongodb").Collection<OldCall>) => Promise<T>,
): Promise<T> {
  const client = await new MongoClient(setting("MONGO_URI")).connect();
  try {
    return await use(client.db().collection<OldCall>("calls"));
  } finally {
    await client.close();
  }
}

/** Where the API told the recorder to put the video. Without a recorder, the start fails first. */
export function recordingPlace(callId: string): Promise<string> {
  return database(async (calls) => {
    for (let tries = 0; tries < 600; tries++) {
      const { recording } = (await calls.findOne({ _id: callId })) ?? {};
      if (recording?.status === "failed") return recording.key;
      await sleep(200);
    }
    throw new Error(
      `the recording of call ${callId} never failed to start: is a recorder running?`,
    );
  });
}

/** Puts a file into the old storage, as the recorder does. */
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

/** Makes one call older, and runs the daily job that deletes old recordings. */
export async function daysPass(callId: string, days: number): Promise<void> {
  await database(async (calls) => {
    const call = await calls.findOne({ _id: callId });
    if (call === null) throw new Error(`no call ${callId}`);
    const startedAt = new Date(
      call.startedAt.getTime() - days * 24 * 3600 * 1000,
    );
    await calls.updateOne({ _id: callId }, { $set: { startedAt } });
  });
  const connection = new Redis(setting("REDIS_URL"), {
    maxRetriesPerRequest: null,
  });
  const queue = new Queue("maintenance", { connection, prefix: "peyam" });
  await queue.add("recording-retention", {}, { removeOnComplete: true });
  await queue.close();
  await connection.quit();
}
