import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { LiveFileNotices } from "./adapters/driven/live/live-file-notices.js";
import { FilesDataOwner } from "./adapters/driven/organizations/files-data-owner.js";
import { MemberPictureFiles } from "./adapters/driven/organizations/member-picture-files.js";
import { OrganizationUploadRules } from "./adapters/driven/organizations/organization-upload-rules.js";
import { DbContentRemovals } from "./adapters/driven/persistence/db-content-removals.js";
import { DbFileChecks } from "./adapters/driven/persistence/db-file-checks.js";
import { DbFileRepository } from "./adapters/driven/persistence/db-file.repository.js";
import { DbStorageLedger } from "./adapters/driven/persistence/db-storage-ledger.js";
import { SharpPhotoMaker } from "./adapters/driven/photos/sharp-photo-maker.js";
import { CustomerStorageLimits } from "./adapters/driven/plans/customer-storage-limits.js";
import { FileJobsConsumer } from "./adapters/driving/messaging/file-jobs.consumer.js";
import { FileSchedules } from "./adapters/driving/schedules/file-schedules.js";
import { FileUploadController } from "./adapters/driving/web/file-upload.controller.js";
import { FileController } from "./adapters/driving/web/file.controller.js";
import { CheckFiles } from "./application/check-files.service.js";
import { CheckQueue } from "./application/check-queue.js";
import { CleanUp } from "./application/clean-up.service.js";
import { ContentJudge } from "./application/content-judge.js";
import { ContentKeeper } from "./application/content-keeper.js";
import { DirectUploadService } from "./application/direct-upload.service.js";
import { FileAccess } from "./application/file-access.js";
import { FileAudience } from "./application/file-audience.js";
import { FileDeletion } from "./application/file-deletion.js";
import { FileErasure } from "./application/file-erasure.js";
import { FileReader } from "./application/file-reader.service.js";
import { FileRemoval } from "./application/file-removal.js";
import { FileUses } from "./application/file-uses.js";
import { Intake } from "./application/intake.js";
import { ContentRemovals } from "./application/ports/content-removals.js";
import { FileChecks } from "./application/ports/file-checks.js";
import { FileNotices } from "./application/ports/file-notices.js";
import { FileRepository } from "./application/ports/file.repository.js";
import { PhotoMaker } from "./application/ports/photo-maker.js";
import { StorageLedger } from "./application/ports/storage-ledger.js";
import { StorageLimits } from "./application/ports/storage-limits.js";
import { UploadRules } from "./application/ports/upload-rules.js";
import { Reservation } from "./application/reservation.js";
import { StorageAudit } from "./application/storage-audit.js";
import { StorageRoom, StorageUsage } from "./application/storage-room.js";
import { StoredContents } from "./application/stored-contents.js";

const ADAPTERS = [
  { provide: FileRepository, useClass: DbFileRepository },
  { provide: FileChecks, useClass: DbFileChecks },
  { provide: StorageLedger, useClass: DbStorageLedger },
  { provide: ContentRemovals, useClass: DbContentRemovals },
  { provide: UploadRules, useClass: OrganizationUploadRules },
  { provide: PhotoMaker, useClass: SharpPhotoMaker },
  { provide: StorageLimits, useClass: CustomerStorageLimits },
  { provide: FileNotices, useClass: LiveFileNotices },
];

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [OrganizationsAreaModule],
  controllers: [FileController, FileUploadController],
  providers: [
    ...ADAPTERS,
    Intake,
    ContentKeeper,
    Reservation,
    DirectUploadService,
    FileReader,
    FileAccess,
    FileAudience,
    FileDeletion,
    FileRemoval,
    FileUses,
    StorageRoom,
    StorageUsage,
    StoredContents,
    CheckQueue,
    CheckFiles,
    ContentJudge,
    CleanUp,
    StorageAudit,
    FileErasure,
    FileJobsConsumer,
    FileSchedules,
    MemberPictureFiles,
    FilesDataOwner,
  ],
  exports: [FileUses, FileAudience, StorageRoom, StorageUsage],
})
export class FilesModule {}
