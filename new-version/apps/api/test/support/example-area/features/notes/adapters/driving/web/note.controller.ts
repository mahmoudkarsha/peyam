import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { mapPage, type Page, PageRequest } from "@/shared/http/page.js";
import { IdempotencyKey, IdParam } from "@/shared/http/request-values.js";
import { NoteService } from "../../../application/note.service.js";
import { type NoteResponse, toNoteResponse } from "./note.response.js";
import { WriteNoteRequest } from "./write-note.request.js";

/** `/v1/notes`. A real feature has permissions of its own. The example borrows those of conversations. */
@Controller("v1/notes")
export class NoteController {
  constructor(private readonly notes: NoteService) {}

  /** Lists the organization's notes. */
  @Needs("conversation:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { limit, cursor }: PageRequest,
  ): Promise<Page<NoteResponse>> {
    return mapPage(
      await this.notes.list(caller, limit, cursor),
      toNoteResponse,
    );
  }

  /** Shows one note. */
  @Needs("conversation:read")
  @Get(":noteId")
  async get(
    @CurrentMember() caller: MemberCaller,
    @IdParam("noteId") id: string,
  ): Promise<NoteResponse> {
    return toNoteResponse(await this.notes.get(caller, id));
  }

  /** Writes a note. */
  @Needs("conversation:createGroup")
  @Post()
  async write(
    @CurrentMember() caller: MemberCaller,
    @Body() { title }: WriteNoteRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<NoteResponse> {
    const note = await this.notes.write(caller, title, idempotencyKey);
    response.location(`/v1/notes/${note.id}`);
    return toNoteResponse(note);
  }

  /** Shows a note to everybody. */
  @Needs("conversation:createGroup")
  @Post(":noteId/share")
  @HttpCode(HttpStatus.OK)
  async share(
    @CurrentMember() caller: MemberCaller,
    @IdParam("noteId") id: string,
  ): Promise<NoteResponse> {
    return toNoteResponse(await this.notes.share(caller, id));
  }
}
