import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { DirectUploads } from "./direct-uploads.js";
import { FileStorage } from "./file-storage.js";
import type { S3Options } from "./s3/client.js";
import { S3DirectUploads } from "./s3/s3-direct-uploads.js";
import { S3FileStorage } from "./s3/s3-file-storage.js";

function optionsOf(config: ConfigService<Env, true>): S3Options {
  const endpoint = config.get("S3_ENDPOINT", { infer: true });
  return {
    endpoint,
    publicEndpoint:
      config.get("S3_PUBLIC_ENDPOINT", { infer: true }) ?? endpoint,
    region: config.get("S3_REGION", { infer: true }),
    bucket: config.get("S3_BUCKET", { infer: true }),
    accessKeyId: config.get("S3_ACCESS_KEY", { infer: true }),
    secretAccessKey: config.get("S3_SECRET_KEY", { infer: true }),
  };
}

/** Where uploaded files are kept (`storage: seaweedfs`, DEP-FILE-02). */
@Global()
@Module({
  providers: [
    {
      provide: FileStorage,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new S3FileStorage(optionsOf(config)),
    },
    {
      provide: DirectUploads,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new S3DirectUploads(optionsOf(config)),
    },
  ],
  exports: [FileStorage, DirectUploads],
})
export class FileStorageModule {}
