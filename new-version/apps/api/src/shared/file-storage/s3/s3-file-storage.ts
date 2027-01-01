import type { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { unavailable } from "../storage-unavailable.error.js";
import { attachment, inline } from "../content-disposition.js";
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

  async deleteFolder(folder: string, limit: number): Promise<number> {
    const { Contents = [] } = await this.client
      .send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: folder,
          MaxKeys: limit,
        }),
      )
      .catch(unavailable);
    const keys = Contents.flatMap(({ Key }) => (Key === undefined ? [] : Key));
    for (const key of keys)
      // oxlint-disable-next-line no-await-in-loop -- one connection to the storage is enough
      await this.delete(key);
    return keys.length;
  }

  downloadUrl(
    key: string,
    fileName: string,
    contentType = "application/octet-stream",
    seconds: number = LINK_SECONDS.OPEN,
  ): Promise<string> {
    return this.link(key, attachment(fileName), contentType, seconds);
  }

  async viewUrl(
    key: string,
    fileName: string,
    contentType: string,
    seconds: number = LINK_SECONDS.OPEN,
  ): Promise<string> {
    return this.link(key, inline(fileName, contentType), contentType, seconds);
  }

  /** Both headers are part of the signature: whoever has the link can't make a page of the file. */
  private link(
    key: string,
    disposition: string,
    contentType: string,
    seconds: number,
  ): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: disposition,
      ResponseContentType: contentType,
    });
    return getSignedUrl(this.signer, command, { expiresIn: seconds });
  }
}
