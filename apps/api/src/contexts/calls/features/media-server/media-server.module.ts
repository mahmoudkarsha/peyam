import { Module } from "@nestjs/common";
import { LiveKitMediaEvents } from "./adapters/driven/livekit/livekit-media-events.js";
import { LiveKitMediaRooms } from "./adapters/driven/livekit/livekit-media-rooms.js";
import { LiveKitRecorder } from "./adapters/driven/livekit/livekit-recorder.js";
import { LiveKitServer } from "./adapters/driven/livekit/livekit-server.js";
import { MediaEvents } from "./application/ports/media-events.js";
import { MediaRooms } from "./application/ports/media-rooms.js";
import { Recorder } from "./application/ports/recorder.js";

/** LiveKit with its recorder Egress (ADR 0005). */
@Module({
  providers: [
    LiveKitServer,
    { provide: MediaRooms, useClass: LiveKitMediaRooms },
    { provide: Recorder, useClass: LiveKitRecorder },
    { provide: MediaEvents, useClass: LiveKitMediaEvents },
  ],
  exports: [MediaRooms, Recorder, MediaEvents],
})
export class MediaServerModule {}
