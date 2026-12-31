import type { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { unavailable } from "../storage-unavailable.error.js";
import { attachment } from "../content-disposition.js";
import { FileStorage, LINK_SECONDS } from "../file-storage.js";
import { createClient, createSigner, type S3Options } from "./client.js";

/** Files in an S3 bucket: SeaweedFS, or a provider with the same API. */
export class S3FileStorage extends FileStorage {
  private readonly client: S3Client;
  private readonly signer: S3Client;
  private readonly bucket: string;

  constructor(options: S3Options) {
    super();
    this.bucket = options.bucket;
    this.client = createClient(options);
    this.signer = createSigner(options);
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client
      .send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      )
      .catch(unavailable);
  }

  async get(key: string): Promise<Readable> {
    const { Body } = await this.client
      .send(new GetObjectCommand({ Bucket: this.bucket, Key: key }))
      .catch(unavailable);
    return Body as Readable;
  }

  async delete(key: string): Promise<void> {
    await this.client
      .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
      .catch(unavailable);
  }

  downloadUrl(key: string, fileName: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: attachment(fileName),
    });
    return getSignedUrl(this.signer, command, { expiresIn: LINK_SECONDS });
  }
}
