import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import {
  cursorOf,
  mapPage,
  type Page,
  pageOf,
  readCursor,
} from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import type { RecordingLink } from "../../../application/ports/recording-files.js";
import { RecordingService } from "../../../application/recording.service.js";
import {
  ListRecordingAccessesRequest,
  ListRecordingsRequest,
  NewRecordingLinkRequest,
} from "./recording.requests.js";
import {
  type RecordingAccessResponse,
  type RecordingResponse,
  toAccessResponse,
  toRecordingResponse,
} from "./recording.responses.js";

/** The recordings of the active organization, for its owners only. There is no other way to one (ADR 0006). */
@Controller("v1")
export class RecordingController {
  constructor(private readonly recordings: RecordingService) {}

  @Needs("recording:read")
  @Get("recordings")
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { cursor, limit, ...filter }: ListRecordingsRequest,
  ): Promise<Page<RecordingResponse>> {
    const found = await this.recordings.list(caller, {
      ...filter,
      after: cursor === undefined ? undefined : readCursor(cursor, PLACE),
      limit,
    });
    const page = pageOf(
      found.map((view) => ({ id: view.state.id, view })),
      limit,
      ({ id, view }) => cursorOf(view.state.startedAt, id),
    );
    return mapPage(page, ({ view }) => toRecordingResponse(view));
  }

  @Needs("recording:read")
  @Get("recordings/:recordingId")
  async get(
    @CurrentMember() caller: MemberCaller,
    @IdParam("recordingId") id: string,
  ): Promise<RecordingResponse> {
    return toRecordingResponse(await this.recordings.get(caller, id));
  }

  @Needs("recording:delete")
  @Delete("recordings/:recordingId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentMember() caller: MemberCaller,
    @IdParam("recordingId") id: string,
  ): Promise<void> {
    await this.recordings.delete(caller, id);
  }

  @Needs("recording:read")
  @Post("recordings/:recordingId/links")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async link(
    @CurrentMember() caller: MemberCaller,
    @IdParam("recordingId") id: string,
    @Body() { use }: NewRecordingLinkRequest,
  ): Promise<RecordingLink> {
    return this.recordings.link(caller, id, use);
  }

  @Needs("recording:read")
  @Get("recording-accesses")
  async accesses(
    @CurrentMember() caller: MemberCaller,
    @Query() { cursor, limit, recordingId }: ListRecordingAccessesRequest,
  ): Promise<Page<RecordingAccessResponse>> {
    const found = await this.recordings.listAccesses(caller, {
      recordingId,
      after: cursor === undefined ? undefined : readCursor(cursor, PLACE),
      limit,
    });
    const page = pageOf(
      found.map((view) => ({ id: view.access.id, view })),
      limit,
      ({ id, view }) => cursorOf(view.access.createdAt, id),
    );
    return mapPage(page, ({ view }) => toAccessResponse(view));
  }
}

/** By time, and by ID where two have the same. */
const PLACE = ["time", "id"] as const;
