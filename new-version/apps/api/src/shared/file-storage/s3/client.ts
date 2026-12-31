import { S3Client } from "@aws-sdk/client-s3";

/** How to reach the storage. */
export interface S3Options {
  /** Where the app reaches the storage: `http://seaweedfs:8333`, or the provider's endpoint. */
  endpoint: string;
  /** Where browsers reach it: `https://files.example.com`, or the provider's endpoint. */
  publicEndpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

/** For what the app reads and writes itself. */
export function createClient(options: S3Options): S3Client {
  return clientFor(options.endpoint, options);
}

/** For links. The host is part of the signature, so they are signed for the address browsers use. */
export function createSigner(options: S3Options): S3Client {
  return clientFor(options.publicEndpoint, options);
}

function clientFor(endpoint: string, options: S3Options): S3Client {
  return new S3Client({
    endpoint,
    region: options.region,
    credentials: {
      accessKeyId: options.accessKeyId,
      secretAccessKey: options.secretAccessKey,
    },
    forcePathStyle: true, // bucket in the path, not in the host name
    requestChecksumCalculation: "WHEN_REQUIRED", // not every S3-compatible server knows the newer checksums
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}
