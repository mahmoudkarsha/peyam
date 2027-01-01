import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UseInterceptors,
} from "@nestjs/common";
import type { Request, Response } from "express";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LINK_SECONDS } from "@/shared/file-storage/file-storage.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { IdempotencyKey, IdParam } from "@/shared/http/request-values.js";
import { FileDeletion } from "../../../application/file-deletion.js";
import { FileReader } from "../../../application/file-reader.service.js";
import { Intake } from "../../../application/intake.js";
import type { FilePerson } from "../../../application/upload.js";
import { FileContentQuery } from "./file.requests.js";
import {
  type FileResponse,
  type FileWithLinksResponse,
  toFileResponse,
  toFileWithLinks,
} from "../../../application/file-message.js";
import { OneFileInterceptor, uploadedFile } from "./one-file.interceptor.js";

/** A browser keeps the address of a content for this long. Its link is valid for a bit more, and the one for a player much longer. */
const KEPT_SECONDS = LINK_SECONDS.OPEN - 15;

/** Who asks, in which organization. */
export const personOf = ({ id, organizationId }: MemberCaller): FilePerson => ({
  organizationId,
  userId: id,
});

/** Files that come through the app, and everything about one that is there. */
@Controller("v1/files")
export class FileController {
  constructor(
    private readonly intake: Intake,
    private readonly files: FileReader,
    private readonly deletion: FileDeletion,
  ) {}

  @Needs("file:create")
  @Post()
  @LocationOf("/v1/files")
  @UseInterceptors(OneFileInterceptor)
  async create(
    @CurrentMember() caller: MemberCaller,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @Req() request: Request,
  ): Promise<FileResponse> {
    return toFileResponse(
      await this.intake.store({
        ...personOf(caller),
        ...uploadedFile(request),
        idempotencyKey,
      }),
    );
  }

  @Needs("file:read")
  @Get(":fileId")
  async get(
    @CurrentMember() caller: MemberCaller,
    @IdParam("fileId") fileId: string,
  ): Promise<FileWithLinksResponse> {
    return toFileWithLinks(await this.files.get(personOf(caller), fileId));
  }

  @Needs("file:create")
  @Delete(":fileId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentMember() caller: MemberCaller,
    @IdParam("fileId") fileId: string,
  ): Promise<void> {
    await this.deletion.delete(personOf(caller), fileId);
  }

  @Needs("file:read")
  @Get(":fileId/content")
  async content(
    @CurrentMember() caller: MemberCaller,
    @IdParam("fileId") fileId: string,
    @Query() { size }: FileContentQuery,
    @Res() response: Response,
  ): Promise<void> {
    const url = await this.files.contentUrl(personOf(caller), fileId, size);
    response
      .status(HttpStatus.FOUND)
      .set("Cache-Control", `private, max-age=${String(KEPT_SECONDS)}`)
      .location(url)
      .end();
  }
}
