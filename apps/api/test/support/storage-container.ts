import { CreateBucketCommand } from "@aws-sdk/client-s3";
import { type StartedTestContainer, Wait } from "testcontainers";
import {
  createClient,
  type S3Options,
} from "@/shared/file-storage/s3/client.js";
import { baseOf } from "./containers.js";
import { TEST_PASSWORD } from "./test-password.js";

const PORT = 8333;
const BUCKET = "test-files";

const LOGINS = JSON.stringify({
  identities: [
    {
      name: "test",
      credentials: [{ accessKey: "test", secretKey: TEST_PASSWORD }],
      actions: ["Admin", "Read", "Write", "List", "Tagging"],
    },
  ],
});

/**
 * Starts SeaweedFS with its data in memory, and makes a bucket. Its volumes are small: a bucket takes seven, and with large ones a busy
 * computer has no room for them, so that every upload fails.
 */
export async function startStorage(): Promise<{
  container: StartedTestContainer;
  options: S3Options;
}> {
  const container = await baseOf("seaweedfs")
    .withEntrypoint(["/bin/sh", "-c"])
    .withCommand([
      `echo '${LOGINS}' > /tmp/s3.json && exec weed server -dir=/data -ip.bind=0.0.0.0 -volume.max=500 ` +
        `-master.volumeSizeLimitMB=16 -s3 -s3.port=${PORT} -s3.config=/tmp/s3.json`,
    ])
    .withExposedPorts(PORT)
    .withTmpFs({ "/data": "rw" })
    .withWaitStrategy(Wait.forHttp("/healthz", PORT))
    .start();
  const endpoint = `http://${container.getHost()}:${container.getMappedPort(PORT)}`;
  const options = {
    endpoint,
    publicEndpoint: endpoint,
    region: "us-east-1",
    bucket: BUCKET,
    accessKeyId: "test",
    secretAccessKey: TEST_PASSWORD,
  };
  await makeBucket(options);
  return { container, options };
}

/** The server answers before it takes writes, so it is asked again. */
async function makeBucket(options: S3Options): Promise<void> {
  const client = createClient(options);
  client.config.maxAttempts = () => Promise.resolve(10);
  await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
  client.destroy();
}
