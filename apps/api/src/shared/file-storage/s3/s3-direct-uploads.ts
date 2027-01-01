import {
  CopyObjectCommand,
  DeleteObjectCommand,
  NoSuchKey,
  paginateListObjectsV2,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { type AnnouncedFile, DirectUploads } from "../direct-uploads.js";
import { INCOMING } from "../file-key.js";
import { LINK_SECONDS } from "../file-storage.js";
import { unavailable } from "../storage-unavailable.error.js";
import { createClient, createSigner, type S3Options } from "./client.js";

/** Uploads that go from the browser to the bucket. */
export class S3DirectUploads extends DirectUploads {
  private readonly client: S3Client;
  private readonly signer: S3Client;
  private readonly bucket: string;

  constructor(options: S3Options) {
    super();
    this.bucket = options.bucket;
    this.client = createClient(options);
    this.signer = createSigner(options);
  }

  uploadUrl(
    uploadKey: string,
    { contentType, sizeBytes }: AnnouncedFile,
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: uploadKey,
      ContentType: contentType,
      ContentLength: sizeBytes,
    });
    return getSignedUrl(this.signer, command, {
      expiresIn: LINK_SECONDS.UPLOAD,
      // Left out of the signature otherwise, and then any type and size would be accepted.
      signableHeaders: new Set(["content-type", "content-length"]),
    });
  }

  async accept(uploadKey: string, fileKey: string): Promise<boolean> {
    try {
      await this.client.send(
        new CopyObjectCommand({
          Bucket: this.bucket,
          CopySource: `${this.bucket}/${uploadKey}`,
          Key: fileKey,
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof NoSuchKey || (error as Error).name === "NoSuchKey")
        return false;
      return unavailable(error);
    }
  }

  async delete(uploadKey: string): Promise<void> {
    await this.client
      .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: uploadKey }))
      .catch(unavailable);
  }

  async deleteBefore(time: Date): Promise<number> {
    let deleted = 0;
    const pages = paginateListObjectsV2(
      { client: this.client },
      { Bucket: this.bucket, Prefix: INCOMING },
    );
    for await (const { Contents = [] } of pages) {
      for (const { Key, LastModified } of Contents) {
        if (
          Key === undefined ||
          LastModified === undefined ||
          LastModified >= time
        )
          continue;
        await this.delete(Key);
        deleted += 1;
      }
    }
    return deleted;
  }
}
