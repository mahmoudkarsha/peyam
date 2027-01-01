import type {
  FilePurpose,
  FileStatus,
  RejectReason,
  StoredFile,
} from "../domain/file.js";

/** A file as others see it, without where it is. */
export interface FileSummary {
  readonly id: string;
  readonly name: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly purpose: FilePurpose;
  readonly status: FileStatus;
  readonly rejectReason?: RejectReason | undefined;
  readonly createdAt: Date;
}

/** Leaves out the keys, and who uploaded it. */
export function summaryOf({ state }: StoredFile): FileSummary {
  const { id, name, contentType, sizeBytes, purpose, status } = state;
  const { rejectReason, createdAt } = state;
  return {
    id,
    name,
    contentType,
    sizeBytes,
    purpose,
    status,
    rejectReason,
    createdAt,
  };
}
