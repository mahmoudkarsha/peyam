import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";
import { Public } from "@/shared/authentication/marks.js";
import { MediaServerEvents } from "../../../application/media-server-events.service.js";
import { rawBodyOf } from "./raw-body.js";

/** For the media server only. Nobody is logged in here: each event is signed, over its body. */
@Controller("v1/media-server-events")
// All events of all calls come from one address, and a lost one leaves somebody in a call who is gone.
@SkipThrottle()
export class MediaServerEventController {
  constructor(private readonly events: MediaServerEvents) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async receive(
    @Req() request: Request,
    @Headers("authorization") authorization?: string,
  ): Promise<void> {
    await this.events.receive(await rawBodyOf(request), authorization);
  }
}
