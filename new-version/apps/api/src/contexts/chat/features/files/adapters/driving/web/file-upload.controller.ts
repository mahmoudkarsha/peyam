import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { IdempotencyKey, IdParam } from "@/shared/http/request-values.js";
import { DirectUploadService } from "../../../application/direct-upload.service.js";
import { personOf } from "./file.controller.js";
import { NewFileUploadRequest } from "./file.requests.js";
import {
  type FileResponse,
  toFileResponse,
} from "../../../application/file-message.js";

/** Where the content of a large file goes. */
export interface FileUploadResponse {
  file: FileResponse;
  uploadUrl: string;
  uploadExpiresAt: string;
}

/** Large files, which go to the storage directly. */
@Controller("v1")
export class FileUploadController {
  constructor(private readonly uploads: DirectUploadService) {}

  @Needs("file:create")
  @Post("file-uploads")
  async start(
    @CurrentMember() caller: MemberCaller,
    @Body() { name, contentType, sizeBytes }: NewFileUploadRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<FileUploadResponse> {
    const { file, uploadUrl, uploadExpiresAt } = await this.uploads.start({
      ...personOf(caller),
      name,
      contentType,
      sizeBytes,
      idempotencyKey,
    });
    response.location(`/v1/files/${file.id}`);
    return {
      file: toFileResponse(file),
      uploadUrl,
      uploadExpiresAt: uploadExpiresAt.toISOString(),
    };
  }

  @Needs("file:create")
  @Post("files/:fileId/complete")
  @HttpCode(HttpStatus.NO_CONTENT)
  async complete(
    @CurrentMember() caller: MemberCaller,
    @IdParam("fileId") fileId: string,
  ): Promise<void> {
    await this.uploads.complete(personOf(caller), fileId);
  }
}
