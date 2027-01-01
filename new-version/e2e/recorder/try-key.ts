// What the storage lets somebody do who has the key of Egress. It runs in the container of the stand-in, which has that key:
//   node try-key.ts <bucket>
// It prints one line of JSON: for each try "allowed", or the status of the refusal.
import { randomUUID } from "node:crypto";
import {
  CompleteMultipartUploadCommand,
  CopyObjectCommand,
  CreateBucketCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListBucketsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
  UploadPartCommand,
} from "@aws-sdk/client-s3";

const [, , Bucket = ""] = process.argv;
const storage = new S3Client({
  endpoint: "http://seaweedfs:8333",
  region: "us-east-1",
  forcePathStyle: true,
});
const Key = `recordings/${randomUUID()}.mp4`;
const Body = "what was said";

/** As Egress sends a large file. */
async function writeInParts(): Promise<void> {
  const at = { Bucket, Key: `recordings/${randomUUID()}.mp4` };
  const { UploadId } = await storage.send(new CreateMultipartUploadCommand(at));
  const part = { ...at, UploadId, PartNumber: 1, Body };
  const { ETag } = await storage.send(new UploadPartCommand(part));
  await storage.send(
    new CompleteMultipartUploadCommand({
      ...at,
      UploadId,
      MultipartUpload: { Parts: [{ ETag, PartNumber: 1 }] },
    }),
  );
}

const TRIES: Readonly<Record<string, () => Promise<unknown>>> = {
  "write a recording": async () =>
    storage.send(new PutObjectCommand({ Bucket, Key, Body })),
  "write one in parts": writeInParts,
  "read it": async () => storage.send(new GetObjectCommand({ Bucket, Key })),
  "ask for its size": async () =>
    storage.send(new HeadObjectCommand({ Bucket, Key })),
  "list recordings": async () =>
    storage.send(new ListObjectsV2Command({ Bucket, Prefix: "recordings/" })),
  "list everything": async () =>
    storage.send(new ListObjectsV2Command({ Bucket })),
  "see a bucket": async () => {
    const { Buckets = [] } = await storage.send(new ListBucketsCommand());
    if (Buckets.length === 0) throw new Error("none");
  },
  "write beside recordings": async () =>
    storage.send(new PutObjectCommand({ Bucket, Key: "x.txt", Body })),
  "write into a folder with a similar name": async () =>
    storage.send(
      new PutObjectCommand({ Bucket, Key: "recordings-2/x.txt", Body }),
    ),
  "write out of the folder": async () =>
    storage.send(
      new PutObjectCommand({ Bucket, Key: "recordings/../x.txt", Body }),
    ),
  "write into the public bucket": async () =>
    storage.send(
      new PutObjectCommand({ Bucket: `${Bucket}-public`, Key, Body }),
    ),
  "copy it out": async () =>
    storage.send(
      new CopyObjectCommand({
        Bucket: `${Bucket}-public`,
        Key: "x.mp4",
        CopySource: `${Bucket}/${Key}`,
      }),
    ),
  "make a bucket": async () =>
    storage.send(new CreateBucketCommand({ Bucket: "of-egress" })),
  "delete several": async () => {
    const { Errors = [] } = await storage.send(
      new DeleteObjectsCommand({ Bucket, Delete: { Objects: [{ Key }] } }),
    );
    if (Errors.length > 0) throw new Error(Errors[0]?.Code);
  },
  "delete it": async () =>
    storage.send(new DeleteObjectCommand({ Bucket, Key })),
};

/** The status, or what the answer says when its status is 200. */
function refusalIn(error: unknown): string {
  if (error instanceof S3ServiceException)
    return String(error.$metadata.httpStatusCode);
  return error instanceof Error ? error.message : "refused";
}

const results: Record<string, string> = {};
for (const [name, attempt] of Object.entries(TRIES)) {
  try {
    await attempt();
    results[name] = "allowed";
  } catch (error) {
    results[name] = refusalIn(error);
  }
}
process.stdout.write(`${JSON.stringify(results)}\n`);
