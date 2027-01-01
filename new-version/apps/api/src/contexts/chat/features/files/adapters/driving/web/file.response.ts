import type { FileWithLinks } from "../../../application/file-reader.service.js";
import {
  type FileSummary,
  summaryOf,
} from "../../../application/file-summary.js";
import type { StoredFile } from "../../../domain/file.js";

/** A file, as the contract describes it. */
export interface FileResponse extends Omit<FileSummary, "createdAt"> {
  createdAt: string;
}

/** The same, with links when it is `READY`. */
export interface FileWithLinksResponse extends FileResponse {
  downloadUrl?: string;
  viewUrl?: string;
  urlExpiresAt?: string;
}

/** What is undefined isn't in the answer. */
export function toFileResponse(file: StoredFile): FileResponse {
  const summary = summaryOf(file);
  return { ...summary, createdAt: summary.createdAt.toISOString() };
}

/** The links are only there when the file is `READY`. */
export function toFileWithLinks({
  file,
  links,
}: FileWithLinks): FileWithLinksResponse {
  if (links === undefined) return toFileResponse(file);
  const { downloadUrl, viewUrl, expiresAt } = links;
  return {
    ...toFileResponse(file),
    downloadUrl,
    ...(viewUrl === undefined ? {} : { viewUrl }),
    urlExpiresAt: expiresAt.toISOString(),
  };
}
