import type { Readable } from "node:stream";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, type S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { assertShown, attachment, inline } from "../content-disposition.js";
import { FileStorage, LINK_SECONDS } from "../file-storage.js";
import { createClient, createSigner, type S3Options } from "./client.js";

/** Files in an S3 bucket: SeaweedFS (`STORAGE=seaweedfs`) or a remote provider (`STORAGE=s3`). */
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
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }),
    );
  }

  async get(key: string): Promise<Readable> {
    const { Body } = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Body as Readable;
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  downloadUrl(key: string, fileName: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: attachment(fileName),
    });
    return getSignedUrl(this.signer, command, { expiresIn: LINK_SECONDS });
  }

  async viewUrl(key: string, fileName: string, contentType: string): Promise<string> {
    assertShown(contentType);
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: inline(fileName),
      ResponseContentType: contentType, // the type we checked, not the one that was uploaded
    });
    return getSignedUrl(this.signer, command, { expiresIn: LINK_SECONDS });
  }
}
