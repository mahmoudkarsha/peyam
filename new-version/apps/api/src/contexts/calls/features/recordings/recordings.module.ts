import { Module } from "@nestjs/common";
import { EmailModule } from "@/shared/email/email.module.js";
import { MediaServerModule } from "../media-server/index.js";
import { NeighboursModule } from "../neighbours/index.js";
import { DbRecordingAccessRepository } from "./adapters/driven/persistence/db-recording-access.repository.js";
import { DbRecordingRepository } from "./adapters/driven/persistence/db-recording.repository.js";
import { DiskRecordingSpace } from "./adapters/driven/server/disk-recording-space.js";
import { StoredRecordingFiles } from "./adapters/driven/storage/stored-recording-files.js";
import { RecordingSwitchedListener } from "./adapters/driving/events/recording-switched.listener.js";
import { RecordingMailConsumer } from "./adapters/driving/messaging/recording-mail.consumer.js";
import { RecordingConsumer } from "./adapters/driving/messaging/recording.consumer.js";
import { RecordingSchedules } from "./adapters/driving/schedules/recording-schedules.js";
import { RecordingController } from "./adapters/driving/web/recording.controller.js";
import { CallRecorder } from "./application/call-recorder.service.js";
import { RecordingAccessRepository } from "./application/ports/recording-access.repository.js";
import { RecordingFiles } from "./application/ports/recording-files.js";
import { RecordingSpace } from "./application/ports/recording-space.js";
import { RecordingRepository } from "./application/ports/recording.repository.js";
import { RecordingKeeper } from "./application/recording-keeper.service.js";
import { RecordingNotices } from "./application/recording-notices.service.js";
import { RecordingUsage } from "./application/recording-usage.js";
import { RecordingService } from "./application/recording.service.js";

/** Binds every port to its adapter (DES-HEX-02c). `RecordingService` isn't exported: only its own controller opens recordings. */
@Module({
  imports: [NeighboursModule, MediaServerModule, EmailModule],
  controllers: [RecordingController],
  providers: [
    CallRecorder,
    RecordingKeeper,
    RecordingNotices,
    RecordingService,
    RecordingUsage,
    RecordingConsumer,
    RecordingMailConsumer,
    RecordingSchedules,
    RecordingSwitchedListener,
    { provide: RecordingRepository, useClass: DbRecordingRepository },
    {
      provide: RecordingAccessRepository,
      useClass: DbRecordingAccessRepository,
    },
    { provide: RecordingFiles, useClass: StoredRecordingFiles },
    { provide: RecordingSpace, useClass: DiskRecordingSpace },
  ],
  exports: [CallRecorder, RecordingKeeper, RecordingUsage],
})
export class RecordingsModule {}
