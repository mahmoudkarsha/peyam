import { CopyObjectCommand, DeleteObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { assertShown } from "../content-disposition.js";
import { PUBLIC_CACHE, PublicFiles } from "../public-files.js";
import { createClient, type S3Options } from "./client.js";

export interface S3PublicOptions extends S3Options {
  /** `S3_PUBLIC_BUCKET`: a second bucket, which everybody may read. */
  publicBucket: string;
  /** `PUBLIC_FILES_URL`: where browsers find it, without a `/` at the end. */
  publicUrl: string;
}

/** Public copies, in a bucket of their own, so no mistake with a path can open the private one. */
export class S3PublicFiles extends PublicFiles {
  private readonly client: S3Client;
  private readonly options: S3PublicOptions;

  constructor(options: S3PublicOptions) {
    super();
    this.options = options;
    this.client = createClient(options);
  }

  async publish(key: string, contentType: string): Promise<void> {
    assertShown(contentType);
    await this.client.send(
      new CopyObjectCommand({
        CopySource: `${this.options.bucket}/${key}`,
        Bucket: this.options.publicBucket,
        Key: key,
        MetadataDirective: "REPLACE", // take the headers below, not those of the private file
        ContentType: contentType,
        CacheControl: PUBLIC_CACHE,
      }),
    );
  }

  async unpublish(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.options.publicBucket, Key: key }));
  }

  url(key: string): string {
    return `${this.options.publicUrl}/${key}`;
  }
}
