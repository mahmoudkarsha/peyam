import type { PhotoSize } from "@/shared/file-storage/photos/clean-photo.js";
import {
  type FilePurpose,
  type FileStatus,
  type RejectReason,
  StoredFile,
} from "../../../domain/file.js";

/** A row of `chat.files`, with those of `chat.file_pictures` that belong to it. */
export interface FileRow {
  id: string;
  organization_id: string;
  uploaded_by: string;
  purpose: FilePurpose;
  status: FileStatus;
  name: string;
  content_type: string;
  size_bytes: string;
  stored_bytes: string;
  file_key: string | null;
  upload_key: string | null;
  reject_reason: RejectReason | null;
  uploaded_at: Date | string | null;
  unused_since_at: Date | string | null;
  check_attempts: number;
  created_at: Date | string;
  pictures: { size: PhotoSize; file_key: string; size_bytes: number }[] | null;
}

/** What every statement reads of `chat.files f`. */
export const COLUMNS = `f.id, f.organization_id, f.uploaded_by, f.purpose, f.status, f.name, f.content_type, f.size_bytes,
  f.stored_bytes, f.file_key, f.upload_key, f.reject_reason, f.uploaded_at, f.unused_since_at, f.check_attempts, f.created_at,
  (select json_agg(json_build_object('size', p.size, 'file_key', p.file_key, 'size_bytes', p.size_bytes))
   from chat.file_pictures p where p.organization_id = f.organization_id and p.file_id = f.id) as pictures`;

const dateOf = (value: Date | string | null): Date | undefined =>
  value === null ? undefined : new Date(value);

/** The file that a row is. */
export function toFile(row: FileRow): StoredFile {
  return StoredFile.restore({
    id: row.id,
    organizationId: row.organization_id,
    uploadedBy: row.uploaded_by,
    purpose: row.purpose,
    status: row.status,
    name: row.name,
    contentType: row.content_type,
    sizeBytes: Number(row.size_bytes),
    storedBytes: Number(row.stored_bytes),
    fileKey: row.file_key ?? undefined,
    uploadKey: row.upload_key ?? undefined,
    pictures: (row.pictures ?? []).map((picture) => ({
      size: picture.size,
      fileKey: picture.file_key,
      sizeBytes: picture.size_bytes,
    })),
    rejectReason: row.reject_reason ?? undefined,
    uploadedAt: dateOf(row.uploaded_at),
    unusedSince: dateOf(row.unused_since_at),
    checkAttempts: row.check_attempts,
    createdAt: new Date(row.created_at),
  });
}
